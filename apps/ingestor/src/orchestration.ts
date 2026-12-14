export async function runFeedGroups(
  runners: readonly (() => Promise<void>)[],
  controller: AbortController,
): Promise<void> {
  const results = await Promise.allSettled(
    runners.map(async (runner) => {
      try {
        await runner();
      } catch (error) {
        if (!controller.signal.aborted) controller.abort(error);
        throw error;
      }
    }),
  );
  const failures = results
    .filter((result): result is PromiseRejectedResult => result.status === "rejected")
    .map((result) => result.reason);
  if (failures.length > 0) {
    throw new AggregateError(failures, "One or more feed groups stopped");
  }
}

export async function publishWithAbort(
  publish: () => Promise<void>,
  signal: AbortSignal,
  timeoutMs: number,
): Promise<void> {
  if (signal.aborted) throw signal.reason;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortHandler: (() => void) | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("event publish timed out")), timeoutMs);
    abortHandler = () => reject(signal.reason);
    signal.addEventListener("abort", abortHandler, { once: true });
  });
  try {
    await Promise.race([publish(), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
    if (abortHandler) signal.removeEventListener("abort", abortHandler);
  }
}
