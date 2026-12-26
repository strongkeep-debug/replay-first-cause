# Did the replay repair a speculative branch?

Rule: repaired
Symptom: prediction diverged or an early frame mismatch vanished after correction, with a clean output sink.
Action: Record the correction as recovered. Retain the discarded attempt and restore target as a regression fixture.
Check: Every surviving input and transition agrees with the reference, and every confirmed goal has exactly one corresponding output across all attempts.

Compare the branch in effect after the last restore. The first error in the raw stream might be on a discarded prediction. Do not treat the oldest mismatch or the last occurrence of an arbitrary tick in a truncated capture as the answer. Reconstruct the active prefix and check the declared horizon before comparing.

A replay of identical values also deserves a regression case. It exercises the effects path even if no predicted value differed. A matching final score alone is insufficient. A transient discrepancy on a retained step or an incorrect sink count still needs investigation.
