# Did peers consume different confirmed inputs?

Rule: input-drift
Symptom: confirmed button mismatch or different authoritative commands at a surviving tick.
Action: Compare the frame-indexed input buffers at the first mismatch and trace the player slot, tick mapping and order of arrival.
Check: Replay both peers from the same preceding snapshot with the same confirmed command for each player. Compare every resulting field.

Inspect actual commands before chasing a state hash. A different command can be a no-op at a movement boundary. If restoring just that command produces no visible change, report the input discrepancy without blaming it for a later goal. Check whether a later transition also disagrees with the deterministic update applied to its own preceding state.

In the lane example, stepping left at position zero produces the same position as waiting. A mismatch there is a real disagreement in the input logs. It is not evidence that a subsequent goal is invalid. In a larger engine keep the individual commands in deterministic player order and explicitly record local delay.
