# Capture contract

[Open a complete trace](fixtures/double-effect.json) beside this page. A recorder owns a monotonic sequence counter and a physical output log. Neither rolls back with the game.

## Lane v1

The JSON object has `format` equal to `lane-v1`, integer `horizon` between 1 and 20,000, exactly that many authoritative commands in `reference`, and at most 100,000 ordered `records`. Use 8 MiB or less for the CLI. At tick zero the position and score are both zero. There is no goal signal.

Each command is an integer −1, 0 or 1. Add it to the position and clamp at zero. Reaching 3 scores a point and puts the player at zero. Only that transition sets the goal signal. Record the post-step values. One confirmed goal calls for one audible cue.

Each record has `seq` equal to its one-based position, with no gaps. There are three operations.

| op | Additional fields | Meaning |
| --- | --- | --- |
| step | tick, input, confirmed, position, score, goal | Advance the retained branch by one tick. Use booleans for confirmed and goal, positions 0–2 and nonnegative integer scores up to 100,000. |
| restore | to | Load the state immediately **after** this earlier tick. A restore to zero clears all retained steps. A restore to the current tick is invalid. |
| play | from | Record one actual output. Give the sequence number of an earlier scoring step, even if a restore has since discarded it. |

This is a closed capture. Drain output queues before exporting. If the engine acknowledges a predicted command without simulating again, annotate the original step with that confirmation. Agreement with the reference cannot stand in for the acknowledgement. Extra properties are ignored. Do not export a whole game log.

## Read the result

1. Any structural error, including an early end, yields `trace-gap`. An unconfirmed step on the surviving branch then takes priority as `prediction-open`. Neither result assigns a simulation or sound fault.
2. Compare in tick order. On the same tick, report command differences first, then local transition errors, then playback errors. The first finding is a place to start investigating. Later findings can be independent.
3. Test the transition against the actual retained predecessor and actual command. A bad write can make many later states disagree with the independent reference. Only new impossible transitions count as additional bad writes.
4. Compare physical plays across all attempts with the **retained** goal signal. Zero plays on a goal means missed. More than one means duplicate. Any play on a tick without a goal means phantom. A goal flag inconsistent with the rules gets its own state finding.
5. With zero findings, `repaired` means at least one restore occurred, even if both attempts were identical. `clean` means no restore occurred.

`firstMismatch` records the earliest raw disagreement with the reference, even on a discarded pass. `firstStateDrift` is the first *retained* differing output. `finalStateMatches` compares the three output fields at the horizon. None alone says whether the user heard the right cue.

For [the nested example](fixtures/nested.json), the first and second scoring attempts are records 3 and 10. Plays 4 and 11 mean a duplicate at tick 3. At tick 4 record 12 gets the position wrong. Muting the second cue would leave that separate transition error unresolved.

The CLI returns 0 for a completed analysis, including a mismatch. Inspect `status` to make a regression gate. It returns 2 for unreadable or incomplete input, and 1 for tool or verification failure. Fresh receipts are ephemeral. The fixed example under [proof](proof/) is the one to share.

## Limits and background

This model does not infer dropped records before the counter was assigned, measure the listener's device or recover unlogged state. A multiplayer adapter needs an event key that distinguishes actors and repeated events on one tick. Include each field that affects subsequent transitions in the comparison. Deliberately cancelable sounds need their own accounting.

For related approaches, see [SnapNet on rollback and audiovisual state](https://www.snapnet.dev/blog/netcode-architectures-part-2-rollback/), [GGRS on forcing reconciliation in a sync test](https://docs.rs/ggrs/latest/ggrs/struct.SyncTestSession.html), [Photon Quantum on event handling](https://doc.photonengine.com/quantum/v3/manual/quantum-ecs/game-events) and [Snopek Games on tracking down mismatches](https://www.snopekgames.com/tutorial/2022/rollback-netcode-godot-part-5-state-hashing-and-mismatches/). Those pages are background reading. The pack indexes only the original cards.
