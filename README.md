# NextStep

**A station copilot for Lenskart: it tracks the job state, suggests the next SOP step, and warns the operator about a detected deviation before the work moves on. The operator keeps control.**

Track 07, Staff Assistance (Factory + Store) · Vision Hack, 19 December 2026 · solo entry · role: AI Product Manager.

**At a glance:** factory gate **false**, M1 87.5% against a 90% bar, wrong-step recall 80%, the single blocker tick undecided at this key, detected in some runs and missed in others, cost $0.0014 per job. Store gate true. On Lenskart's own ceiling clips, M1 0.083.

**Live:** https://nextstep-vision-hack.vision-hack-4072.chatgpt.site · **Repo:** https://github.com/universe-admin/vision-hack-2026 · **Loom:** https://www.loom.com/share/6d20a34c670547eaa74b3310647b6e8e

---

## Submission links

| | |
| --- | --- |
| Live build | https://nextstep-vision-hack.vision-hack-4072.chatgpt.site · the hackathon host (52.206.87.147.sslip.io) was shut down with the event infrastructure on 21 December 2026 and its address reassigned, so this is the current build; this line is the only place the URL lives |
| Code | https://github.com/universe-admin/vision-hack-2026 |
| Loom walkthrough | https://www.loom.com/share/6d20a34c670547eaa74b3310647b6e8e |

Keys, tokens and any Lenskart data are out of this repo. `.env.example` lists what the app needs.

## The problem

Lenskart's glazing and final-fit station runs on a job card: prescription, lens type, coating, frame, and a fixed order of steps. A new operator does not hold that sequence yet, and an experienced one stops holding it around the two-hundredth pair of a shift. The errors that follow are not optical mysteries, they are identity, orientation and sequence mistakes: the wrong blank, the lens flipped, blocked before the layout is confirmed, the verification pass skipped, the pair packed before QC. Each one is cheap to stop at the station and expensive once it is in a box.

NextStep is a camera at the station that keeps the state of the job, states the next step in under two seconds, and flags a wrong step while it can still be undone. The same engine answers the store question with no camera at all: given a prescription, the stock and the rules, what is the next right step, for example what to offer when the frame the customer wants is out of stock.

The two numbers it is built to move, in Lenskart's own words: **assembly errors per 1,000 pairs**, and **time to train new staff**.

## What this proves, in three sentences

NextStep demonstrates a camera-assisted factory workflow and a rules-first store workflow, with measured sequential factory latency of 1757 ms p50 and 2019 ms p95. Across five synthetic evaluation runs, factory M1 is 0.875 and wrong-step recall is 0.8, with the single blocker tick, H03 frame 2, undecided across runs on an identical model next step, so the factory gate is false and 0 of 5 runs shipped; on six real Lenskart ceiling CCTV clips, single-frame M1 is 0.083 and the three-frame result is 0.167. The prototype demonstrates procedural assistance and explicit refusal boundaries, not production-ready error prevention: optical quality is out of scope, a scanned prescription needs the operator's confirmation, and store suggestions stay under advisor control because the store cases are self-authored.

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

## The track's three criteria, in its words

| The brief asks | Our measure | Measured, from `eval/results.json` |
| --- | --- | --- |
| Right next step, checked against the answer key | M1 | factory 0.875 hidden, 0.862 practice; store 1.0 hidden, 1.0 practice |
| Wrong steps caught | M2 | factory 0.8 hidden, 1.0 practice; store 1.0 hidden, 0.833 practice |
| False alarms raised | M3 | factory 0.0 hidden, 0.048 practice per clean frame; store 0.0 both sets |
| Time from the action to the instruction | M4 | factory p50 1757 ms, p95 2019 ms; store p50 1632 ms hidden, 1664 ms practice |

**Model note, 19 December 17:12.** The deployed build runs `gemini-3.8-flash`, and the five-run table measured on it is in `eval/results-3.8-flash.json`. Its medians: factory_hidden M1 0.9583 identical in all five runs, M1_model 0.875, M2 0.8 with the single blocker tick caught in one run and missed in four, M3 0.0, p50 2076 ms and p95 2433 ms; factory_practice M1 0.931, M2 1.0, p95 2470 ms; store M1 1.0 in both sets, M2 0.833 practice and 1.0 hidden, M3 0.0; cost 0.0027 USD per job, 2.70 per 1,000 pairs. The factory gate holds in one run of five and fails on that one tick, so the ship gate stays false. p95 sits close to the 2500 ms bar and one practice run went over it at 2607 ms, so the latency margin is thin. Every earlier figure in these documents was measured on `gemini-3.5-flash` and is kept beside these rather than deleted or retracted.

## What is measured today, and what is not

| | Status |
| --- | --- |
| Next-step accuracy, error recall, false alarms, latency, factory | `[measured]` five runs, commit 8064eb3, medians: M1 0.875 against a 0.90 bar, M2 0.8 against 0.85, the single blocker tick undecided across runs, p50 1757 ms, p95 2019 ms. **Gate false, 0 of 5 runs shipped.** |
| Same, store | `[measured]` hidden set: M1 1.0, M2 1.0 (5 of 5 wrong moments), M3 0.0. The harness gate returned true, but complete release evidence is pending: store p95 is pending, the bar was set after the first run, and all 24 moments are ours. Store stays advisor-supervised and suggest-only. |
| The one blocker tick | `[measured]` H03 frame 2, undecided at this key: detected in three of five fresh runs and missed in two, while the model's next step was identical every time. The state sentence reads equally as holding a cloth and as about to check alignment, so the key cannot settle it from the text. |
| Baseline without the agent, the number judges ask for first | `[pending]` a re-run on the current key. The earlier baseline was measured against an older key and is withdrawn rather than compared. |
| Cost per job, from real token counts | `[measured]` $0.0014 per job and $1.40 per 1,000 pairs, median across five runs |
| Single-user sequential latency | `[measured]` p50 1757 ms, p95 2019 ms across five runs; the 5778 ms figure is a three-concurrent-call capacity number |
| Messy subset: gloves, occlusion, low light, two jobs in frame | `[pending]`, the next run |
| Lenskart's own footage, first run | `[measured]` 6 clips hand-keyed: M1 0.083 single frame, 0.167 with a three-frame window. Ceiling CCTV at two to three metres; the step boundary is not in the image. See `docs/03-evals.md`. |
| Lenskart's baseline error rate per 1,000 pairs | `[pending]` internal data, week one |
| Lenskart's current ramp time for a new assembler | `[pending]` internal data, week one |

The headline a judge should take: **the factory face does not pass its own gate, and the reason is one tick in one case.** Five runs, M1 at 0.875 against a 0.90 bar, and one blocker tick that is undecided at this key: detected in some runs and missed in others on the same sentence, so `gate.ship` is false and 0 of 5 runs shipped. The tick is H03 frame 2, where the model and the answer key disagree about whether a clean comes before the alignment check, and no deterministic guard can see an intention. The store face passes every bar. The documents also say plainly that the sets are synthetic and ours, and that on Lenskart's own ceiling footage the engine scores 0.083, which is the limit a judge should test first.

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
| Report M1 next to M1_model | the perception-only score is lower than the shipped figure in every run and the step graph is what closes the gap; a single number would hide where the accuracy comes from, and would also hide the graph's blind spot |
| A downward bench camera is the sensor, not ceiling CCTV | on Lenskart's own ceiling clips M1 fell to 0.083 from 87.5% on the synthetic set, and no model work recovers a step boundary that was never photographed |
| Publish a failed gate rather than tune it | one blocker miss vetoes the factory face, and a systematic miss we can explain is worth more than an average we tuned |
| Factory launch vetoed; store eligible for controlled validation only | Factory M1 is 0.875 against 0.90, M2 is 0.8 against 0.85, and H03 frame 2 is undecided across runs, so the factory gate is false and 0 of 5 runs shipped. The store harness gate is true, but all 24 store moments are self-authored, practice recall is 0.833, the store bar was set after the first run, and store p95 is pending. Store remains suggest-only; a passing harness gate is not production approval. |
| No operator scoring, no person-level metrics | a station that scores its operator is off by the second shift |

## Not building

No stock reservation or order creation, no lab integration, no multi-station dashboard, no operator analytics, no glasses hardware. Each is a different buyer and a different risk, and each is named in `docs/05-vision.md` as a later move rather than implied as done.

## Demo, five minutes

- **30 seconds.** The station, the job card, and the two Lenskart numbers this is meant to move.
- **3 minutes, the H03 walkthrough.** Put the out-of-order station state on screen and let the guard flag it: the record shows the alignment check behind what the frame shows, and the banner names the step to redo. Then say the thing that is still wrong, out loud: the single blocker tick is undecided: on one sentence that reads equally as holding a cloth and as about to check alignment, the model calls it a wrong step in some runs and not in others, so no code rule can settle it. That is the failure this ships with, and it is why the gate reads false.
- **1 minute.** The store face on an out-of-stock prescription, showing the rule ID that produced the next action, and one prescription scan refused rather than guessed.
- **30 seconds.** The numbers on screen: M1 87.5% against a 90% bar, recall 80%, the blocker tick undecided across runs, $0.0014 a pair.

The miss is the demo. A team that shows its blocker failing and can say exactly why is more convincing than a team that shows a clean run, because the judges are going to find the failure anyway.
