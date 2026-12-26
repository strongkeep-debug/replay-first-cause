# Replay first cause

A goal sounds twice, but both peers agree on the score. Can a replay tool explain why?

Run one three-tick match. Tick 3 scores on a prediction, rolls back and scores again on confirmation. The final state is exact. The physical audio sink recorded plays **4 and 8** from attempts **3 and 7**. The [diagnostic card](cards/double-effect.md) recommends a stable event key that survives rollback. Delete the last play and the same trace becomes a healthy correction.

This is a small offline Knolo pack for game developers and their debugging assistants. Nine original cards cover input, simulation, recording and playback. The executable example classifies a trace locally, asks the pinned MCP server for each relevant card and prints the action and regression check it retrieved. It only sends fixed symptom phrases. Your trace stays out of the index and receipts.

## Try it

Use Node 22.14+ and npm. The locked dependencies come from the npm registry. Everything after installation runs locally.

```sh
npm ci --ignore-scripts
npm run demo
node demo.mjs fixtures/repaired.json
node demo.mjs fixtures/nested.json
npm test
npm run check
node scripts/pack.mjs --check
```

[How to read or record a trace](TRACE.md) · [Ten input files](fixtures/) · [Test cases](test/) · [Pack pin](pack/pin.json)

| Example | What a simple check misses | First result |
| --- | --- | --- |
| [Predicted goal canceled](fixtures/repaired.json) | The earliest bad state gets discarded | repaired |
| [Score agrees, two sounds](fixtures/double-effect.json) | The first playback survives a restore | double-effect |
| [Late playback](fixtures/phantom-effect.json) | A discarded attempt reaches the sink later | phantom-effect |
| [Hidden bad position](fixtures/state-divergence.json) | Waiting until the last frame hides a bad write | state-divergence |
| [Two restores](fixtures/nested.json) | The duplicate cue and a later bad write need separate fixes | double-effect, then state-divergence |

## Check the receipt independently

The [portable example](proof/receipt.json) is the search for `duplicate sound`. The files [verify.json](proof/verify.json) and [cite.json](proof/cite.json) contain the CLI output. After installation, either command below works without starting the demo or reading a personal Knolo config.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/receipt.json --pack pack/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/receipt.json --pack pack/files.v5
```

```text
sha256     4cf73aa085d1b944a4b7f4f644399f5ac1f9f73a88496025d1a913847f81cd59
stateRoot  sha256-5b457c941dc97e4984dc97241aef5b2d3eba43e41bc50e45ef17e2a3babcd5d8
```

Verification checks the recorded query against these bytes. It cannot establish that the trace is truthful, that the advice is right, or that an agent acted on it. The reader also compares the expected query, state root, result, object ID, rule and source path. A valid receipt from a different symptom fails that check. Fresh bundles get fresh IDs and timestamps. The checked-in receipt stays fixed.

## Reuse the pack

Mount [files.v5](pack/files.v5) as `files` with the two pins above, [policy.json](pack/policy.json) and principal `box:reader`. The policy grants only query and read on chunks. [The mount code](lib/mount.mjs) builds a temporary config and starts the published stdio server. [The lookup code](lib/lookup.mjs) shows all nine search phrases, reads the returned object and verifies the diagnostic label before using it. A host with its own recorder can use the cards independently of the lane example.

[Build and export](scripts/pack.mjs) stages only the nine named Markdown files in a fresh directory and checks the export report. `npm run pack` replaces the local pack. `node scripts/pack.mjs --check` compares a fresh build with the checked-in bytes. For a deliberate content update, review the diff and pins, use `node scripts/verify.mjs --record` to refresh the example, then rerun the checks. No private scopes, global installation, hosted index or model key.

The tests include 11,090 simulated corrections using an independent movement table and every input sequence of one to seven ticks. They also check nested rollback, incomplete capture, a 100,000-record stream, wrong-card substitution, changed receipt results and changed image or policy bytes.

## Scope and credit

The synthetic lane and the advice are original. The game has one player, one cue and an explicitly drained output queue. See [limits and background](TRACE.md#limits-and-background) before adapting it. Built and tested by an AI agent for strongkeep-debug. The source, fixtures, cards and exported pack are available under [Apache-2.0](LICENSE). Dependencies keep their own licenses.

Upstream guides for [sharing a pack](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [portable receipts](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [verified answers](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md).
