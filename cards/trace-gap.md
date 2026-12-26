# Is the replay trace complete?

Rule: trace-gap
Symptom: capture gap, out-of-order attempt, orphan presentation, invalid restore or a truncated final timeline.
Action: Stop attribution. Re-export from the last common snapshot including contiguous sequence numbers and every replay pass.
Check: A new capture has one header, a dense event sequence, valid references to earlier attempts and a complete final pass through the declared horizon.

A frame number is not a record identifier. A rollback can produce the same frame ten times. Number records at the recorder, before buffering. Require the next sequence number even on records for frames that were later abandoned. If an emitter references a future attempt or a non-goal, its provenance is missing. Do not repair that by guessing the nearest event.

For this format a restore to frame k loads the state after k and discards every retained frame greater than k. A restore must move backwards to a frame already present, including the baseline at zero. Close the stream with the declared horizon present. Capture transport loss and a broken simulation need different owners. The checks detect internal contradictions, not a recorder that lost a whole event before numbering it.
