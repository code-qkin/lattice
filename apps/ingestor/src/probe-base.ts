import { loadRootConfig } from "@lattice/config";
import { NatsJetStreamEventBus } from "@lattice/event-bus";
import { EventRacer } from "@lattice/provider-router";
import { createBaseNewHeadsFeed } from "./base-feed.js";

const config = loadRootConfig();
if (!config.BASE_WS_ENABLED) throw new Error("Set BASE_WS_ENABLED=true to authorize the external probe");

const { feed, health } = createBaseNewHeadsFeed(config);
const result = await new EventRacer().firstValid([feed], 30_000);
const bus = await NatsJetStreamEventBus.connect(
  config.NATS_URL,
  config.EVENT_STREAM,
  config.EVENT_SUBJECT,
  "lattice-base-probe",
);
await bus.publish(result.event);
await bus.close();

console.log(
  JSON.stringify(
    {
      mode: "READ_ONLY_EXTERNAL_PROBE",
      event: result.event,
      provider: health.get(config.BASE_WS_PROVIDER_ID),
    },
    null,
    2,
  ),
);
