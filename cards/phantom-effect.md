# Which cue escaped a discarded prediction?

Rule: phantom-effect
Symptom: phantom goal sound, ghost point animation or a one-shot emitted without a final goal at that tick.
Action: Trace the emitted cue back to its originating attempt. Delay irreversible cues until confirmation or cancel the speculative effect if the medium supports it.
Check: Replay an incorrect goal prediction followed by a correction to no goal. The final state should match the reference and the sink should record zero irreversible cues at that tick.

A rollback can discard speculative simulation records. It cannot take back a sound already heard. A recorder for the presentation sink must survive rollback. Track the source attempt of every output. A sound emitted on a discarded attempt is only a phantom if its semantic event is absent on the final branch. If the same event occurred on the replacement branch, count emissions across both attempts.

The example uses a monotonically recorded physical sink and one type of event for a single entity. In a game with several actors the event identity needs more fields. A stable key might include the match, tick, entity generation, event type and per-tick ordinal.
