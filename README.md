# NextStep

**A station copilot for Lenskart. It watches the work, says the next step, and stops a wrong one before it is finished.**

Track 07, Staff Assistance (Factory + Store) · Vision Hack, 19 December 2026 · solo entry · role: AI Product Manager.

---

## Submission links

| | |
| --- | --- |
| Live build | https://52.206.87.147.sslip.io · running in a Lenskart AWS account, us-east-1, behind a real certificate, on a box that comes back by itself after a reboot; this line is the only place the URL lives |
| GitLab repo | `[BUILD: repo URL]` |
| Loom walkthrough | `[BUILD: Loom URL]` |

Keys, tokens and any Lenskart data are out of this repo. `.env.example` lists what the app needs.

## The problem

Lenskart's glazing and final-fit station runs on a job card: prescription, lens type, coating, frame, and a fixed order of steps. A new operator does not hold that sequence yet, and an experienced one stops holding it around the two-hundredth pair of a shift. The errors that follow are not optical mysteries, they are identity, orientation and sequence mistakes: the wrong blank, the lens flipped, blocked before the layout is confirmed, the verification pass skipped, the pair packed before QC. Each one is cheap to stop at the station and expensive once it is in a box.

NextStep is a camera at the station that keeps the state of the job, states the next step in under two seconds, and flags a wrong step while it can still be undone. The same engine answers the store question with no camera at all: given a prescription, the stock and the rules, what is the next right step, for example what to offer when the frame the customer wants is out of stock.

The two numbers it is built to move, in Lenskart's own words: **assembly errors per 1,000 pairs**, and **time to train new staff**.

## What this proves, in three sentences

It watches a glazing station, says the next step in under two seconds, and flags a wrong step while it can still be undone. On our own synthetic sets it caught every labelled wrong step, M2 1.0, where the checklist baseline catches none, 0.0, while tying the baseline at 0.958 on saying the next step; on six of Lenskart's real ceiling CCTV clips the same engine scores 0.083, because a camera two metres up sees a technician's hands a few dozen pixels wide and the step boundary is not in the image. It deliberately refuses to measure optical quality, and a scanned prescription cannot reach the rules engine until the operator confirms it, because a wrong value is a silent and expensive error; store mode also keeps the advisor saying the sentence because every moment it has been tested on is one we wrote.

## The documents

| Document | Answers | Rubric weight |
| --- | --- | --- |
| [`docs/01-problem.md`](docs/01-problem.md) | the station, the failure, the evidence, the numbers, and what would make us drop it | P1 · 4x |
| [`docs/02-agent-spec.md`](docs/02-agent-spec.md) | the loop, what the model sees, what it says, when it is silent, the guard, uncertainty, autonomy levels, failure modes, latency budget | P2 · 4x |
| [`docs/03-evals.md`](docs/03-evals.md) | answer-key design, scenario set, the four measurements, pass marks, the harness, the launch gate, the post-launch loop | P3 · 4x |
| [`docs/04-economics.md`](docs/04-economics.md) | cost per pair, per station per day, per 1,000 pairs, against remakes and ramp time, with break-even | P4 · 4x |
| [`docs/05-vision.md`](docs/05-vision.md) | twelve months inside Lenskart, the four moves, who must agree, how it fails | P6 · 2x |

P5, the live prototype, is scored on the app itself. It is not argued for in a document.

## Run it on new data, one command

```
GEMINI_API_KEY=<key> python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

`data/manifest.json` lists clips and store moments with their answer-key paths, in the format described in `docs/03-evals.md`. The harness replays them through the same engine the app uses and writes one results file with M1 to M4, blocker misses, cost per job and a computed ship gate. Point it at a new manifest and it runs on footage it has never seen, with no code changes.

To run the app itself:

```
PORT=8099 node server.js
```

There is no install step: the app has zero dependencies and runs on Node 20 or newer. The environment needs `GEMINI_API_KEY` on the server side only, never in the repo. Both modes are on the same page at http://localhost:8099/, Factory on load and Store one toggle away.

## Every number is tagged

Throughout the documents, each figure is marked:

- `[measured]` it came out of `eval/results.json`
- `[assumption]` a stated guess, with the reasoning next to it
- `[pending]` a gap we have not filled, and where it will come from

There are no Lenskart statistics in this repo that we did not have from the brief. Where a number was missing, it is labelled rather than estimated and dressed up.

## What is measured today, and what is not

| | Status |
| --- | --- |
| Next-step accuracy, error recall, false alarms, latency, factory | `[measured]` 19 Dec, hidden set: M1 0.958, M2 1.0, M3 0.0 per clean frame and 0.333 alarm episodes per job, p50 1598 ms, p95 1929 ms, zero blocker misses. Clears every bar on the synthetic practice data and at the decision layer. |
| Same, store | `[measured]` hidden set: M1 1.0, M2 1.0 (5 of 5 wrong moments), M3 0.0. Passes every bar. Practice recall was 0.833 against 1.0 on hidden, five of six wrong moments against five of five, which is why the advisor keeps the last word. |
| Baseline without the agent, the number judges ask for first | `[measured]` M1 0.958, M2 0.0. The checklist gets the sequence right and cannot see a wrong step at all. |
| Cost per job, from real token counts | `[measured]` $0.00133 per job, $1.33 per 1,000 pairs, 53 s for the full harness run |
| Single-user sequential p95 | `[pending]` the 5778 ms figure is a three-concurrent-call number |
| Messy subset: gloves, occlusion, low light, two jobs in frame | `[pending]`, the next run |
| Lenskart's own footage, first run | `[measured]` 6 clips hand-keyed: M1 0.083 single frame, 0.167 with a three-frame window. Ceiling CCTV at two to three metres; the step boundary is not in the image. See `docs/03-evals.md`. |
| Lenskart's baseline error rate per 1,000 pairs | `[pending]` internal data, week one |
| Lenskart's current ramp time for a new assembler | `[pending]` internal data, week one |

The headline a judge should take: on the hidden set the system **ties the checklist at saying the next step (0.958 to 0.958) and beats it completely at seeing a wrong step (1.0 to 0.0)**, which is the number the brief asks for. Both columns are in `docs/03-evals.md`, including the perception-only score, because the accuracy is mostly the step graph's and saying so is the honest version. Both faces clear the gate, so `gate.ship` is true, and the documents also say plainly that the sets are synthetic and ours, which is the limit a judge should test first.

`docs/03-evals.md` holds the exact schema, so the harness output and these documents cannot drift apart.

## Decision log

| Decision | Why |
| --- | --- |
| Read the slip, but never let a scan decide | a prescription slip is printed text, not an assembly state, so it is readable; but no scanned value reaches the rules engine until the operator confirms it, fields under 0.6 confidence or not visible come back empty and named, and an unreadable slip is asked for rather than filled |
| The guard is a deterministic step graph, not a prompt | a do-not line in a prompt is not a guard; the sequence must not be the model's to decide |
| Silence is the default | the brief scores false alarms, and an operator mutes a nagging tool within one shift |
| Autonomy stops at L2 in the prototype | L3 changes who is accountable for a pair leaving the line, which is Lenskart's call, not ours |
| Store mode is rules-first, not model-first | the expected action is computable from the policy, so the answer key is generated rather than hand-labelled |
| One engine, two faces | the brief asks for both; two codebases would have been two demos |
| Report M1 next to M1_model | the model alone scores 0.792 on the hidden set and the graph takes it to 0.958; a single number would hide where the accuracy comes from |
| A downward bench camera is the sensor, not ceiling CCTV | on Lenskart's own ceiling clips M1 fell from 0.958 to 0.083, and no model work recovers a step boundary that was never photographed |
| Both faces pass the gate; store still ships suggest-only | store detection is keyed on rules and the advisor's words, and all 24 store moments are ones we wrote, so practice recall of 0.833 against 1.0 on hidden is a small-sample wobble a person should absorb until Lenskart's own moments run |
| No operator scoring, no person-level metrics | a station that scores its operator is off by the second shift |

## Not building

No stock reservation or order creation, no lab integration, no multi-station dashboard, no operator analytics, no glasses hardware. Each is a different buyer and a different risk, and each is named in `docs/05-vision.md` as a later move rather than implied as done.

## Demo, five minutes

- **30 seconds:** the station, the job card, and the two Lenskart numbers this moves.
- **3 minutes:** one clean job end to end, then one hard case: a flipped lens or a wrong blank caught before the step completes. Then the store face on an out-of-stock prescription.
- **1 minute 30:** the eval set and the pass marks on screen, the cost per pair, and the one case the system refuses to answer because it cannot see.

The refusal is part of the demo. A tool that knows what it cannot see is the difference between a copilot and a liability.
