import { describe, expect, it } from "vitest";
import { ProofRunGuard } from "../src/proof-run.js";

describe("ProofRunGuard", () => {
  it("accepts only the finite event budget", () => {
    const guard = new ProofRunGuard(2);
    expect(guard.recordEvent()).toEqual({ accepted: true, shouldStop: false, eventsSeen: 1 });
    expect(guard.recordEvent()).toEqual({ accepted: true, shouldStop: true, eventsSeen: 2 });
    expect(guard.recordEvent()).toEqual({ accepted: false, shouldStop: true, eventsSeen: 2 });
  });
});
