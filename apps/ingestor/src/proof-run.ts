export interface ProofRunDecision {
  accepted: boolean;
  shouldStop: boolean;
  eventsSeen: number;
}

export class ProofRunGuard {
  private eventsSeen = 0;
  private stopped = false;

  constructor(private readonly maxEvents: number) {
    if (!Number.isInteger(maxEvents) || maxEvents < 1) {
      throw new Error("Proof-run max events must be a positive integer");
    }
  }

  recordEvent(): ProofRunDecision {
    if (this.stopped) {
      return { accepted: false, shouldStop: true, eventsSeen: this.eventsSeen };
    }
    this.eventsSeen += 1;
    this.stopped = this.eventsSeen >= this.maxEvents;
    return { accepted: true, shouldStop: this.stopped, eventsSeen: this.eventsSeen };
  }
}
