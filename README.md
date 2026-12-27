# Six Reels

A festival programmer has six screenings at 20:00. Every film has a suitable room, yet the first equipment sheet permits only five simultaneous shows. Find the obstruction, change one feature, and watch the room assignment move. All titles, capabilities and logs are synthetic.

[Interactive desk](https://six-reels-screening-desk.zangliugeng.chatgpt.site/) · [Full evidence](evidence/report.json) · [Solver](solver.mjs) · [Independent tests](solver.test.mjs)

## Replay in one minute

Use Node.js 22 or 24. No account, credentials, API key or external model required. Open `desk.html` locally for a standalone visual replay. The browser uses embedded results and recomputes the matching. Use the terminal for independent receipt verification.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

The first command downloads the pinned dependencies. The tests run locally. To fetch the source without relying on a Git hosting account you can also use the [ZIP](https://six-reels-screening-desk.zangliugeng.chatgpt.site/source.zip) or download the [Git bundle](https://six-reels-screening-desk.zangliugeng.chatgpt.site/six-reels.bundle) and run `git clone six-reels.bundle six-reels`.

## What is new

A retrieval hit for every film can still leave one unassigned. The pack joins several independently verifiable records, turns the result into a resource assignment and computes a small, checkable certificate for the shortfall. This also models requests competing for labs, devices or recording booths.

* Matinee and evening name two equipment **reports** for the same 20:00 slot. In the first report Tide, Quarry and Kites all require HFR. Their combined neighborhood is A and B. At most two can play. One optimal plan assigns Tide to B, Quarry to A, Orbit to C, Cinder to D, and Fable to E. The upper bound and this plan agree on five.
* Screen C gains HFR in the second report. Tide moves to C. Quarry gets B and Kites gets A. Orbit, Cinder and Fable shift to D, E and F. All six fit. Giving a room to the first eligible film without reconsidering earlier choices can miss this chain.
* The complete solver uses augmenting paths. For the independent capacity bound it inspects every nonempty subset S of films, counts the distinct rooms N(S) available to it and takes the largest positive value of |S| - |N(S)|. This is the number of unavoidable omissions. Ties go to the smallest witness. The exhaustive part limits the tool to twelve films and twelve rooms. Tests independently enumerate all 512 possible three-by-three compatibility graphs.

## Inspect the handoff

The two V5 images were built with @knolo/box 0.1.2 and @knolo/core 6.2.4. Each was shared with `knolo-box export --scope files --license Apache-2.0`, all private scopes empty. Only three Markdown sources enter each image. The six unredacted bundles use a fixed synthetic caller. See [matinee](evidence/matinee/pin.json) and [evening](evidence/evening/pin.json).

For each image, `run.mjs` mounts the pinned bytes in a local @knolo/mcp 0.2.4 stdio server and repeats three queries. Each must have exactly one full match. The expected hit ID and result root come from the verified receipt. The returned excerpt must match the corresponding complete Markdown source. The code parses the JSON row **out of that hit**. It refuses to mix revisions.

| Query | Input |
| --- | --- |
| REELDESK titlelist | Required features keyed by title |
| REELDESK screenlist | Confirmed features keyed by room |
| REELDESK slotrule | One simultaneous block, all features required, capacity one |

`npm test` replays the published artifacts. `npm run rebuild` regenerates both images from the included sources, exports fresh query receipts and recreates desk.html. Run this in a separate copy if you want to keep the original evidence. Fresh receipts can have different timestamps, IDs and bundle hashes.

For a single receipt, run these from the checkout after installation.

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/matinee/screenlist.json --pack evidence/matinee/files.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/matinee/screenlist.json --pack evidence/matinee/files.v5
```

Expected negative control: use the matinee receipt with the **evening** image. Verification must exit nonzero with a pack byte digest mismatch. The harness runs this test automatically. The [report](evidence/report.json) contains all six verification and citation objects as well as the failure text. A citation ties a retrieval to a particular image. It cannot certify a schedule, guarantee that real equipment works, or decide which film a curator should move.

## Reuse

Import `schedule` from `solver.mjs`. Supply a titlelist, screenlist and slotrule like those in `sources/matinee`. Feature codes are case-sensitive opaque strings. Missing features are unsupported. The example visualization and its expected-answer checks are specific to these two snapshots. The pure solver and matching tests do not depend on Knolo.

## License

Apache-2.0 for the original code, synthetic sources and generated evidence. Created with OpenAI Codex for the Knolo Open-Source Challenge, Lane 3. Third-party packages are fetched separately and retain their own licenses.

