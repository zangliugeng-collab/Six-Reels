# Six Reels

A festival programmer has six screenings at 20:00. Every film has a suitable room, yet the first equipment sheet permits only five simultaneous shows. Find the obstruction, change one feature, and watch the room assignment move. All titles, capabilities and logs are synthetic.

[Interactive desk](https://six-reels-screening-desk.zangliugeng.chatgpt.site/) · [Full evidence](evidence/report.json) · [Solver](solver.mjs) · [Independent tests](solver.test.mjs)

## Replay in one minute

Use Node.js 22 or 24. No account, credentials, API key or external model required. Open `desk.html` locally for a standalone visual replay. The browser uses embedded results and recomputes the matching. Use the terminal for independent receipt verification.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

The first command downloads the pinned dependencies. The tests run locally. The [hosted desk and its downloads](https://six-reels-screening-desk.zangliugeng.chatgpt.site/#repo) preserve the original [d941384](https://github.com/zangliugeng-collab/Six-Reels/tree/d94138496a47ce7fcf260c5ff94a3659919f5f15) matching demo. Clone this GitHub repository for the minimum-move planner and fresh receipt checks. Both versions use the same pinned images and original evidence.

## What is new

A retrieval hit for every film can still leave one unassigned. The pack joins several independently verifiable records, turns the result into a resource assignment and computes a small, checkable certificate for the shortfall. This also models requests competing for labs, devices or recording booths.

* Matinee and evening name two equipment **reports** for the same 20:00 slot. In the first report Tide, Quarry and Kites all require HFR. Their combined neighborhood is A and B. At most two can play. One optimal plan assigns Tide to B, Quarry to A, Orbit to C, Cinder to D, and Fable to E. The upper bound and this plan agree on five.
* Screen C gains HFR in the second report. Tide moves to C. Quarry gets B and Kites gets A. Orbit, Cinder and Fable shift to D, E and F. All six fit. Giving a room to the first eligible film without reconsidering earlier choices can miss this chain.
* The complete solver uses augmenting paths. For the independent capacity bound it inspects every nonempty subset S of films, counts the distinct rooms N(S) available to it and takes the largest positive value of |S| - |N(S)|. This is the number of unavoidable omissions. Ties go to the smallest witness. The exhaustive part limits the tool to twelve films and twelve rooms. Tests independently enumerate all 512 possible three-by-three compatibility graphs.

## How many booked films must move?

Suppose tickets went on sale for the five confirmed films before the new equipment arrived. The first full matching changes all five rooms. Keep Quarry in A, give Kites its first room in B and the same recorded upgrade requires **four** changes. Tide needs C, forcing Orbit, Cinder and Fable one room along the chain.

The terminal replay also asks where to install a single feature if the decision is still open. Of 24 possible additions to the first equipment report, just these four can accommodate every film.

| Add HFR to | Equipment source | Minimum changes | New rooms in title order | Booked films that move |
| --- | --- | ---: | --- | --- |
| F | Simulation | 1 | F A B C D E | Tide |
| E | Simulation | 2 | E A B C D F | Tide, Fable |
| D | Simulation | 3 | D A B C E F | Tide, Cinder, Fable |
| C | Second V5 image | 4 | C A B D E F | Tide, Orbit, Cinder, Fable |

The title order is Tide, Quarry, Kites, Orbit, Cinder, Fable. The original rooms are B, A, unassigned, C, D, E. Only C gained HFR in the exported records. All move counts are derived locally. Each moved title costs one regardless of audience size, and a first booking costs zero.

[planner.mjs](planner.mjs) finds the cheapest complete assignment by tracking the used rooms as a bit mask. For each prefix of titles, any two assignments occupying the same rooms leave exactly the same choices for later films. We can keep just the cheaper prefix. The [tests](planner.test.mjs) independently enumerate all 512 three-by-three eligibility graphs and 34 possible prior bookings per graph (17,408 comparisons).

```js
import { leastMoves, upgradeOptions } from './planner.mjs';
import { readFileSync } from 'node:fs';

const { matinee, evening } = JSON.parse(readFileSync('evidence/report.json', 'utf8'));
console.log(leastMoves(evening.data, matinee.result.allocation));
console.table(upgradeOptions(matinee.data));
```

Pass a baseline in the new title order with one previous room name or `null` per film. A closed room still counts as a change. `leastMoves` returns `null` if a full assignment is impossible. `upgradeOptions` uses the first matching produced by `schedule` as the baseline and tries each missing required feature in each room.

## Verify the two equipment reports

| Report | Byte SHA-256 | State root |
| --- | --- | --- |
| [Before](evidence/matinee/pin.json) | `15ce84773c04f3ad4e6af65530548fc4b98598f94dc67bdda602d5780af9cc5b` | `sha256-4c07bbfcba85326266f8ab5d0c5cb148f119e548c23c774fe4ce6206c4cc2456` |
| [After](evidence/evening/pin.json) | `02c72f8a134a5087b9cd03b59544a041e8ef1968ef11a737f8015d3948a74926` | `sha256-8ccb575cbfc415e544d01e7818f91886e0146b966212e4f818b781a862d2ff8b` |

Each test run exports six new receipts into a temporary directory and verifies and cites those alongside the six published bundles. For each query the replay checks the hit ID and result root against both sets. It rejects a title receipt presented as a room receipt on the same image, even though that receipt passes verification for its own query.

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
