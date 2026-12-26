# What does a clean comparison cover?

Rule: clean
Symptom: complete confirmed history, matching per-step state and one playback per final goal, with no rollback.
Action: Keep this capture as a control. Add a delayed input and a second restore to exercise the recovery path.
Check: Keep the commands, baseline and horizon fixed. Verify the replayed run has the same sequence of surviving states and the same cue counts by tick.

This control has a closed trace and no discarded branch. A replay with no remaining mismatch is classified separately to make the test coverage visible. The example does not measure latency, visual smoothness, unrecorded audio, match fairness or consistency outside the captured fields. A clean comparison cannot establish the absence of all engine defects.

A useful negative control deliberately changes one stored position then recovers on the next frame. Checking just the last score will miss it. A second control emits one extra cue on a predicted branch that is superseded by a confirmed goal. The retained simulation still agrees.
