# Has every surviving input been confirmed?

Rule: prediction-open
Symptom: a speculative input survives at the end of capture, even one that happens to match.
Action: Collect the authoritative acknowledgements and the final replay before treating the trace as settled.
Check: Every surviving step carries a confirmed input from the same authority as the reference run.

A predicted button press that is later replaced cannot by itself establish a lasting desynchronization. The converse matters too. Agreement with a prediction does not establish confirmation. A match with a single provisional step is unfinished even if every printed state agrees. This diagnostic abstains from classifying both simulation and presentation until the final branch is confirmed. It preserves the earliest provisional frame so the next capture can start before it.

If your recorder confirms a prediction without re-simulating it, resolve the acknowledgement onto its own earlier step before export. Do not infer the acknowledgement from equal values. A prediction canceled by a rollback is harmless if no corresponding irreversible action was shown.
