# P3 · Evals, quality bar and launch judgment (4x)

**Position.** The eval set is the deliverable, not the appendix. The brief publishes four measurements and an answer key, so quality here is a number that can be argued with, and the launch decision is a rule that was written before the results came in.

Every figure below is tagged: `[measured]` comes from the run recorded in this document, `[assumption]` is a stated guess, `[pending]` is a gap. There are no Lenskart statistics in this document that did not come from the brief.

**The headline: the gate fails, and the reason is one case.** Five runs against the shipped commit, factory next-step accuracy medians at 0.875 against a 0.90 bar, wrong-step recall at 0.8 against 0.85, and one blocker tick that is undecided at this key, detected in some runs and missed in others on an identical model next step. The factory face does not ship on this evidence. The tick is a single case, understood and named below, and the store face passes. That is the result, and it is worth more to a Lenskart judge than a number we tuned.

## The run

Five runs, 19 Dec 2026, against commit `8064eb3` with the local server serving that build for all five. The aggregate is committed as `eval/results.json` at `9db7569`. Every figure in this document was measured with a live model on that commit; the app's model-unavailable fallback is not part of any number here. Regenerate with:

```
python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

| Run | Factory practice M1 | Factory hidden M1 | Factory hidden M2 | H03 ticks caught | Blocker misses | Factory gate |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 86.2% | 95.8% | 80% | 1/2 | 1 | false |
| 2 | 93.1% | 83.3% | 80% | 1/2 | 1 | false |
| 3 | 86.2% | 87.5% | 80% | 1/2 | 1 | false |
| 4 | 89.7% | 87.5% | 80% | 1/2 | 1 | false |
| 5 | 86.2% | 91.7% | 80% | 1/2 | 1 | false |
| **Median** | **86.2%** | **87.5%** | **80%** | 1/2 | **1** | **false** |

Medians across the five runs, with the spread, because a single run would have flattered us:

**Model note, 19 December 17:12.** The deployed build runs `gemini-3.8-flash`, and the five-run table measured on it is in `eval/results-3.8-flash.json`. Its medians: factory_hidden M1 0.9583 identical in all five runs, M1_model 0.875, M2 0.8 with the single blocker tick caught in one run and missed in four, M3 0.0, p50 2076 ms and p95 2433 ms; factory_practice M1 0.931, M2 1.0, p95 2470 ms; store M1 1.0 in both sets, M2 0.833 practice and 1.0 hidden, M3 0.0; cost 0.0027 USD per job, 2.70 per 1,000 pairs. The factory gate holds in one run of five and fails on that one tick, so the ship gate stays false. p95 sits close to the 2500 ms bar and one practice run went over it at 2607 ms, so the latency margin is thin. Every earlier figure in these documents was measured on `gemini-3.5-flash` and is kept beside these rather than deleted or retracted.


| Metric | Median | Spread across five runs |
| --- | --- | --- |
| Factory hidden M1 next step | 87.5% | 83.3% to 95.8% |
| Factory practice M1 next step | 86.2% | 86.2% to 93.1% |
| Factory hidden M2 wrong steps caught | 80% | 80% in all five runs |
| Blocker misses, recorded set | 1 | 1 in each of the first five runs; undecided across ten |
| Latency p50 | 1757 ms | `[pending]` per-run spread in `results.json` |
| Latency p95 | 2019 ms | `[pending]` per-run spread in `results.json` |
| Cost per job | $0.0014 | `[pending]` per-run spread in `results.json` |
| Cost per 1,000 pairs | $1.40 | |
| Store gate | true | true in all five runs |
| **Ship** | **false** | **0 of 5 runs shipped** |

Store figures come from the single run earlier the same day: hidden M1 1.0, M2 1.0 (5 of 5 wrong moments), M3 0.0 per clean moment, p50 1602 ms; practice M1 1.0, M2 0.833 (5 of 6), M3 0.0. The five-run aggregate returns the store gate true on every run; its per-metric medians are in `results.json`.

These are sequential, single-operator numbers, which is the honest unit: one person at one station. The parallel-load run, three concurrent calls, measured 1845 ms p50 and 5778 ms p95 on factory practice. That is a capacity number and it is deliberately not the quoted one.

M4 needs a repeat-measurement rule before it can be trusted on its own. A single 4157 ms call fails the p95 bar by itself while p50 sat between 1.4 and 1.7 seconds across runs, so p95 is reported as a distribution across repeats rather than as the worst call in one run.

M3 has two rates because they answer different questions. The technical rate divides by clean cases only, clean frames for factory and clean moments for store. The per-job rate counts alarm episodes, and it is the one that describes the station: **consecutive frames of the same step are a single interruption to the person standing there.** The factory practice rate of 0.417 alarm episodes per job is one every two to three pairs, and whether that burden is acceptable on a working line is `[pending]`, because the product has not run on one; the per-frame rate is the version to use when comparing models.

## The one blocker tick, in full

This is the finding that decides the entry, so it is stated without softening.

The hidden set has one case with two scored error ticks, H03. **Tick 1 is now caught in all five runs.** The skip guard added for it does exactly what it was built to do: if the completed step is more than one step ahead of the recorded history, that is a skip, and the step to redo is named in code rather than by the model.

**Tick 2 is undecided.** On the first five runs it was missed in all five. A fresh five runs against the live box found it in three and missed it in two, with the model's next step identical every time; what flips is the model's own wrong_step flag on a state sentence that reads equally as holding a cloth and as about to check alignment. Ten runs in, the honest statement is that the key cannot settle this tick from the text, and neither can the gate. The frame is a cloth in hand, the lensmeter empty, the frame on the bench; the key says the technician is about to clean before the alignment check, and the model reports `completed_step: check_alignment`, which equals the recorded history.

H03 tick 2 exposes a mismatch between the evaluation target and the observable evidence. The key labels a planned action, while the engine reports a completed state consistent with its recorded history, and the deterministic guard cannot resolve that disagreement.

The original result stands: a blocker miss on the recorded run, and a miss in at least two of ten. It will not be removed from the historical result, reclassified to improve the score, or excluded from the launch decision. The next annotation protocol separates observable action onset, verified completion and inferred intention, and Lenskart's quality lead decides which events are operationally meaningful and which are observable with the proposed bench camera. A revised protocol is a new version of the key; the original stays published beside it and the whole gate is re-run against the revision.

Because a blocker miss is a veto and the tick has been missed in at least two of ten runs, **the factory gate is false and nothing ships.** One missed blocker is one wrong pair on a truck, and the rule that says so was written before the run.

## Two more things this run says

**1. On saying the next step, the system no longer beats the checklist, and the earlier tie claim is withdrawn.** The median is 87.5% against a 90% bar. The baseline was measured on a previous version of the key and is withdrawn rather than compared, because the key has changed since; it is `[pending]` a re-run on the current key. Until that exists, this document does not claim a tie, a win or a loss against the checklist, only that the system is below its own bar.

**2. The accuracy is mostly the step graph's, not the model's.** The perception-only score per run is in `results.json` and is lower than the shipped figure in every run; the gap is the deterministic graph correcting the model. That gap is the design working, and it is also why the graph's blind spot is the system's blind spot: where the model's state agrees with the record, the graph has nothing to correct. H03 tick 2 is exactly that case.

## What the real footage shows

Lenskart's practice folders hold more than 40 QC clips and more than 40 fitting clips. We took six of them, hand-wrote a key by watching each clip, and ran the live engine on them.

| Input | M1 next step |
| --- | --- |
| single frame | **0.083**, one frame in twelve |
| three consecutive frames per tick, a motion window | **0.167** |
| our synthetic sets, same engine | 0.875 median across five runs |

Two causes, and they are not equal. The smaller one is taxonomy: our step graph models glazing and final assembly, and these clips show lens inspection and frame-to-lens work, so several steps have no counterpart in the key. The bigger one is sensor placement. The clips are ceiling CCTV, two to three metres up, the technician small in the frame, his hands a few dozen pixels wide, a timestamp overlay across the corner. The detail that would say a step is finished is not in the image.

We also ran the cheap fix a reader will think of before we did: crop the bench region, upscale it, and re-run the same six clips. It scored **M1 0.0**, worse than the uncropped 0.083, and the model answered more vaguely rather than more sharply (`eval/real_footage_crop.json`). This is not a preprocessing problem, so the fix is where the camera is, not what we do to its output.

That is a product finding, not a model finding. A station copilot needs a downward-facing camera at bench distance. The sensor this product is designed around is the operator's phone, which is what the app runs on, and which we could not test because there is no bench here. Fixing the camera is the first thing to do before a pilot, ahead of any accuracy work, because no amount of model quality recovers a step boundary that was never photographed.

## The four measurements

The track's brief asks for three things. This is where each one is measured.

| The brief asks | Our measure | Measured, from `eval/results.json` |
| --- | --- | --- |
| Right next step, checked against the answer key | M1 | factory 0.875 hidden, 0.862 practice; store 1.0 hidden, 1.0 practice |
| Wrong steps caught | M2 | factory 0.8 hidden, 1.0 practice; store 1.0 hidden, 0.833 practice |
| False alarms raised | M3 | factory 0.0 hidden, 0.048 practice per clean frame; store 0.0 both sets |
| Time from the action to the instruction | M4 | factory p50 1757 ms, p95 2019 ms; store p50 1632 ms hidden, 1664 ms practice |
| # | Measurement | Definition | Unit |
| --- | --- | --- | --- |
| M1 | Next step correct | the step the engine says next equals the answer key's step for that tick, within one tick of the action | % of scorable ticks |
| M1_model | Perception only | the same test on the model's own proposal, before the graph corrects it | % of scorable ticks |
| M2 | Wrong steps caught | of all labelled errors, the share flagged before the next step completed | recall |
| M3 | False alarms | deviations spoken that the key does not mark as errors, over clean cases only | per clean frame or moment, and per job |
| M4 | Action to instruction | first frame of the action to the start of the spoken instruction | p50 and p95, ms |

A tick is scorable when the key has a step for it and the annotator has not marked the frame unreadable. Blind ticks are reported separately and never dropped silently.

## The answer key

The key is a timeline per clip, not a label per clip. A clip-level label cannot measure latency, and it cannot tell a missed error from a late one.

```json
{
  "clip_id": "f_014",
  "source": "factory",
  "duration_s": 96,
  "job": {"lens": "SV 1.60 AR", "frame": "rimless", "rx": "R -2.25 / L -2.50"},
  "events": [
    {"t": 4.2, "action": "pick_blank", "step_id": "verify_lens_match",
     "expected_next": "verify_lens_match", "error": null},
    {"t": 21.8, "action": "seat_lens", "step_id": "verify_lens_match",
     "expected_next": "seat_lens",
     "error": {"type": "lens_flipped", "severity": "blocker"}}
  ]
}
```

Rules that make the key defensible:

- **Two annotators per clip, independently**, a third adjudicates. Report Cohen's kappa; the bar is 0.80 on `step_id` and 0.70 on `error.type`. `[pending]`
- **A written protocol before annotation**, fixing what counts as a step boundary, what counts as an error onset, and how partial actions are labelled.
- **Blocker types are listed in the protocol**, not decided case by case: wrong blank, lens flipped, blocked to the wrong mark, pair packed before QC. Everything else is `major` or `minor`.
- **Observability contract.** Every scored error names the observable evidence, the SOP requirement it violates, and the last point at which intervention can prevent the consequence. Inferred intention is labelled separately from observable action and verified completion. A labelled blocker that happens while the system is blind still counts as a miss if no timely intervention was delivered, and disagreements are adjudicated against the written SOP rather than against the model's answer.
- **Store moments use the same shape**, with `expected_next` replaced by the expected next action plus its rule ID, generated from the policy file and spot-checked at 10%.

H03 tick 2 is the case that shows why the protocol needs a rule for planned actions as well as completed ones. A key that scores intent needs a definition of intent that a camera can settle. Ours does not have one yet, and the miss is the evidence.

Annotation cost is real: roughly six minutes per minute of clip with two annotators, so 25 clips of 90 seconds is about 45 annotator-hours. `[assumption]` That is the price of the first run on Lenskart's own footage, and it is the reason the current key was built by us rather than bought.

## The scenario set, and what this run cannot tell you

| Set | In this run | In the brief | Gap |
| --- | --- | --- | --- |
| Factory clips | 12 practice, 12 hidden | 20 to 30 | the rest `[pending]` |
| Factory messy subset (gloves, occlusion, low light, two jobs in frame) | not run | implied by "real person live" | `[pending]`, the honest risk in this document |
| Store moments | 12 practice, 12 hidden | about 300, half hidden | 276 `[pending]` |

**Both sets are synthetic, and we wrote them.** "Hidden" means held out from tuning. It does not mean externally labelled, and it does not mean real. That distinction matters more than any number above, so it belongs here rather than in a footnote.

What the split does protect against: tuning the prompts and the step graph against the same cases that score them. What it does not protect against: our own blind spots. We chose the error taxonomy, so the set cannot contain a failure mode we did not think of, and H03 is the proof that our own key can contain a step the model will never agree with. We staged the footage, so it cannot contain the lighting, the clutter or the interruption of a working line. And a small set cannot distinguish 0.875 from 0.95: 24 scored frames means a single miss moves M1 by four points, which is why the five-run spread is printed next to the median.

The first real test is Lenskart's own footage from the station, annotated with the protocol above and the cost stated. The six-clip run above is a first look at that footage, not a substitute for it. One methodological gap is worth naming too: the store bar was set after the first store run rather than before it, which is why the store numbers are treated as indicative and the factory ones, whose bars were written before the run, are treated as results.

## Scoring, pass marks, and the gate

```
M1 = correct next-step ticks / scorable ticks
M2 = errors flagged before next step / labelled errors
M3 = spoken deviations not in the key / clean cases, and / jobs
M4 = p50 and p95 of (speech onset − action onset)
```

| Measurement | Bar | Factory hidden | Store hidden |
| --- | --- | --- | --- |
| M1 next step | ≥ 0.90 | 0.875 **fail** | 1.0 pass |
| M2 wrong steps caught | ≥ 0.85 | 0.8 **fail** | 1.0 pass |
| M3 false alarms | ≤ 0.2 per clean frame factory, ≤ 0.10 per clean moment store | 0.0 pass | 0.0 pass |
| M4 latency | p50 ≤ 2000 ms, p95 ≤ 3500 ms | 1757 / 2019 pass | p50 1602 pass; p95 pending |
| Blocker misses | 0 | 1 **fail** | n/a |
| **Recorded harness gate** | | **false** | **true; complete latency evidence pending** |

**Ship: false. Zero of five runs shipped.** The blocker rule is the launch judgment and it fired: one missed blocker on the hidden set means the system does not go to a line, whatever the other numbers say. It also failed M1 and M2 on its own merits, which matters less than the veto, because a system that misses a blocker is not made shippable by better averages.

**Launch decision: factory NO-GO, store controlled validation only.**

Resolving H03 is necessary but not sufficient. Factory remains NO-GO until every existing pass mark is met on independently annotated, representative bench-camera footage using Lenskart's own SOP. The store harness gate is true, but production readiness is not established: its cases are self-authored, its bar was set after the first run, practice recall is 0.833 and p95 is pending. Store may proceed to advisor-supervised validation against Lenskart's own policies and counter moments, with no autonomous customer communication and no transaction execution. The combined ship gate remains false.

## The harness

One command, on new data, no code changes:

```
python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

The manifest lists clips and store moments with their key paths. The harness replays each through the same engine the app uses and writes one results file per run plus an aggregate, so a five-run median is a command rather than a spreadsheet. It is the same entry point a Lenskart engineer would run on their own footage, which is the point: the eval is not a notebook.

`eval/results.json`, the contract these documents read from:

```json
{
  "run_at": "2026-12-19T14:24:00+05:30",
  "commit_tested": "8064eb3",
  "model": "gemini-3.5-flash",
  "runs": 5,
  "sets": {
    "factory_practice": {"M1_median": 0.8621, "runs": 5},
    "factory_hidden":   {"M1_median": 0.875, "runs": 5,
                          "M2_median": 0.8, "blocker_misses": 1, "H03_ticks_caught": "1/2"},
    "store_hidden":     {"M1": 1.0, "M2": 1.0, "M3_per_clean_moment": 0.0, "M4_p50": 1602}
  },
  "latency": {"p50_median": 1757, "p95_median": 2019},
  "cost": {"usd_per_job": 0.0014, "usd_per_1000_pairs": 1.40},
  "gate": {"factory": false, "store": true, "ship": false, "runs_shipped": "0/5",
            "decided_by": "H03 tick 2 blocker missed in all five runs"}
}
```

The recorded aggregate still names the original five-run condition in `decided_by`. The repeat set above supersedes that description, not the number in the file.

`gate.factory` and `gate.store` are computed by the harness, and `gate.ship` is the AND of the two. `decided_by` names the condition that blocked the ship, so the file explains itself without this document. Where this document and `results.json` disagree, `results.json` wins and this document is wrong.

## What is still open

| Item | Status |
| --- | --- |
| H03 tick 2 | Undecided at this key: missed in all of the first five runs, detected in three of five fresh runs on an identical model next step. Original result retained. Pending SOP adjudication, observable-action annotation and a bench-camera run. Factory stays NO-GO until the complete gate passes. |
| Baseline re-run on the current key | `[pending]`, and no claim about beating the checklist until it exists |
| Messy subset: gloves, occlusion, low light, two jobs in frame | `[pending]`, the next run |
| Full factory set, 20 to 30 clips | `[pending]`, 24 scored frames run |
| Full store set, about 300 moments | `[pending]`, 24 run |
| Store p95 and store guard corrections | `[pending]` |
| Kappa on the annotation | `[pending]` |
| Lenskart's own footage, bench camera | first run on ceiling clips done: 0.083. A bench-mounted 20 to 30 clip run is the next step. |

**The prescription scan sits outside the scored eval.** The eval runs text cases through the rules engine, which is the decision layer, and the scan is upstream of it, so no measured figure in this document moves because of the scan. It has four manual cases instead: a clean synthetic slip reads all six fields at 0.99 in 2.1 seconds for $0.0008; a slip with two cells painted over returns exactly those two fields empty and named while the other four read correctly; a heavily blurred slip returns readable false and all six unreadable; a real bench frame from Lenskart's ceiling camera returns readable false and all six unreadable. In every failure case it refuses rather than fills, and the operator's confirmation gate is what turns a scan into an input.

## After launch

The loop is what keeps the bar from decaying once the demo is over, and every item has an owner and a trigger rather than a good intention.

1. **Every tick is logged** with frame hash, state, proposal, guard decision and latency. No video of people is kept beyond seven days; the trace keeps the decision, not the person.
2. **A weekly failure review**, owned by the model owner, reads every blocker miss and every spoken false alarm, in that order. Each one becomes a labelled case in the regression set within seven days, and the count of open failures is reported next to the accuracy rather than as a footnote.
3. **A monthly taxonomy review**, owned by the quality lead. H03 is the reason this exists: the key scored a planned clean that the model had no way to see, so the key itself can be the defect. Once a month the key is re-read against the SOP, and any step that cannot be settled from a camera is either removed or given a sensor that can settle it.
4. **Shadow mode before autonomy.** L3 is enabled only after four consecutive weeks at or above the bar on new footage, and the blocker veto is re-applied every week of that run, not only at the end.
5. **Per-station drift alarm.** A five-point drop in M1 over a week pages the station owner. The first check is the camera and the lens type, because a drifting station is usually a moved mount or a new product, not a model regression.
6. **Model changes are gated by the same harness** with the blocker veto applied. A cheaper model that misses one blocker is not a cheaper model, it is a worse product.

## What would make me not launch

This section has already fired. A blocker miss on the hidden set vetoes the factory face, and the veto is why the gate reads false. Beyond it: more than one false alarm per job in production, because operators mute nagging tools within a shift, and a fully loaded cost per 1,000 pairs above the verified value of the rework it prevents. Measured inference cost is encouraging, but the business outcome and the operational cost remain unvalidated (`04-economics.md`).
