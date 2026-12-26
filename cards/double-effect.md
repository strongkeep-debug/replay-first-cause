# Why did the goal sound play twice?

Rule: double-effect
Symptom: duplicate sound, replayed audio, two celebrations for one confirmed goal despite matching final state.
Action: Compare sink emissions by stable event identity across all attempts. Gate irreversible playback once per confirmed event, keeping the record outside rollback state.
Check: Force two replays of a scoring frame. Keep one confirmed goal and count exactly one play at the output sink.

Distinguish a second emission from a second evaluation. A step that returned a goal flag on three attempts and played one sound is healthy. Two sink records for a final goal count as a duplicate, including two records pointing to the same attempt. An event that does not survive has a different diagnosis even if it was played twice.

The fixture key is the scoring tick because the game has one player, one goal sound and at most one goal in a tick. Never use a replay attempt number as the semantic key. Do not merge separate legitimate scores with the same audio clip. Retain a deduplication entry at least as long as an old attempt can still reach the sink.
