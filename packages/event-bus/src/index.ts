import { eventEnvelopeSchema, type EventEnvelope } from "@lattice/contracts";
import {
  JSONCodec,
  RetentionPolicy,
  StorageType,
  connect,
  consumerOpts,
  type JetStreamSubscription,
  type NatsConnection,
} from "nats";

export type EventHandler = (event: EventEnvelope) => Promise<void> | void;

export interface EventBus {
  publish(event: EventEnvelope): Promise<void>;
  subscribe(handler: EventHandler): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

export class MemoryEventBus implements EventBus {
  private readonly handlers = new Set<EventHandler>();

  async publish(event: EventEnvelope): Promise<void> {
    const validated = eventEnvelopeSchema.parse(event);
    await Promise.all([...this.handlers].map((handler) => handler(validated)));
  }

  async subscribe(handler: EventHandler): Promise<() => Promise<void>> {
    this.handlers.add(handler);
    return async () => {
      this.handlers.delete(handler);
    };
  }

  async close(): Promise<void> {
    this.handlers.clear();
  }
}

export class NatsJetStreamEventBus implements EventBus {
  private readonly codec = JSONCodec<EventEnvelope>();
  private readonly subscriptions = new Set<JetStreamSubscription>();

  private constructor(
    private readonly connection: NatsConnection,
    private readonly stream: string,
    private readonly subject: string,
    private readonly consumer: string,
    private readonly deliverNew = false,
  ) {}

  static async connect(
    url: string,
    stream: string,
    subject: string,
    consumer = "lattice-worker",
    deliverNew = false,
  ): Promise<NatsJetStreamEventBus> {
    const connection = await connect({ servers: url, name: "lattice-event-bus" });
    const manager = await connection.jetstreamManager();
    try {
      await manager.streams.info(stream);
    } catch {
      await manager.streams.add({
        name: stream,
        subjects: [subject],
        retention: RetentionPolicy.Limits,
        storage: StorageType.File,
        max_age: 7 * 24 * 60 * 60 * 1_000_000_000,
      });
    }
    return new NatsJetStreamEventBus(connection, stream, subject, consumer, deliverNew);
  }

  async publish(event: EventEnvelope): Promise<void> {
    const validated = eventEnvelopeSchema.parse(event);
    await this.connection.jetstream().publish(this.subject, this.codec.encode(validated), {
      msgID: validated.eventId,
    });
  }

  async subscribe(handler: EventHandler): Promise<() => Promise<void>> {
    const options = consumerOpts();
    options
      .durable(this.consumer)
      .bindStream(this.stream)
      .deliverTo(`${this.subject}.${this.consumer}.delivery`)
      .deliverAll()
      .manualAck()
      .ackExplicit();
    if (this.deliverNew) options.deliverNew();
    const subscription = await this.connection.jetstream().subscribe(this.subject, options);
    this.subscriptions.add(subscription);
    void (async () => {
      for await (const message of subscription) {
        try {
          await handler(eventEnvelopeSchema.parse(this.codec.decode(message.data)));
          message.ack();
        } catch {
          message.nak(1_000);
        }
      }
    })();
    return async () => {
      subscription.unsubscribe();
      this.subscriptions.delete(subscription);
    };
  }

  async close(): Promise<void> {
    for (const subscription of this.subscriptions) subscription.unsubscribe();
    await this.connection.drain();
  }
}
