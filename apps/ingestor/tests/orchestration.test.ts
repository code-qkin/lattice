import { describe, expect, it } from "vitest";
import { publishWithAbort, runFeedGroups } from "../src/orchestration.js";

describe("feed orchestration", () => {
  it("aborts and settles every group when one fails", async () => {
    const controller = new AbortController();
    let secondGroupSettled = false;
    await expect(
      runFeedGroups(
        [
          async () => {
            throw new Error("group failed");
          },
          async () => {
            if (!controller.signal.aborted) {
              await new Promise<void>((resolve) =>
                controller.signal.addEventListener("abort", () => resolve(), { once: true }),
              );
            }
            secondGroupSettled = true;
          },
        ],
        controller,
      ),
    ).rejects.toThrow("One or more feed groups stopped");
    expect(controller.signal.aborted).toBe(true);
    expect(secondGroupSettled).toBe(true);
  });

  it("interrupts a blocked publication when the proof run ends", async () => {
    const controller = new AbortController();
    const result = publishWithAbort(
      () => new Promise<void>(() => undefined),
      controller.signal,
      1_000,
    );
    controller.abort(new Error("proof-run duration cap reached"));
    await expect(result).rejects.toThrow("proof-run duration cap reached");
  });
});
