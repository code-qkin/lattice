# Latency

The M0 envelope already carries chain time, provider receive time, and provider latency. Processing duration is exported as a Prometheus-compatible histogram. Later milestones will add normalized, strategy, decision, signing, submission, on-chain, and confirmation timestamps without changing the envelope version silently.
