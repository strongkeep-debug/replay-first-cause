# Where did a confirmed cue go?

Rule: missed-effect
Symptom: silent confirmed goal, missing output or dropped sound after replay.
Action: Inspect the confirmation queue and the lifetime of its deduplication record. Check the actual output sink before marking a cue as played.
Check: Predict without emitting, restore, then confirm the same goal. Require one play before the closed trace ends.

A reservation in a predicted frame is not proof of audible playback. If the reservation survives the rollback but the queued sound was dropped, a later confirmed frame may be suppressed. Track distinct pending and played states. For effects you can cancel, track cancellation separately and define a new counting rule.

In this example the recorder closes only after the confirmation queue has drained. An open audio queue or a trace that ends in mid-frame does not meet that contract. A large engine also needs a test for audio disabled by player preference. That policy is outside the single-cue example.
