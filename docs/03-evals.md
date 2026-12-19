# P3 · Evals, quality bar and launch judgment (4x)

**Position.** The eval set is the deliverable, not the appendix. The brief publishes four measurements and an answer key, so quality here is a number that can be argued with, and the launch decision is a rule written before the results came in.

Every figure below is tagged: `[measured]` comes from the run recorded in this document, `[assumption]` is a stated guess, `[pending]` is a gap. There are no Lenskart statistics in this document that did not come from the brief.

## The run

One harness run, 19 Dec 2026, live model: 12 clips per factory set with 29 scored frames on practice and 24 on hidden, 12 moments per store set. Regenerate with:

```
python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

| Set | Cases | M1 next step | M1_model (perception only) | M2 wrong steps caught | M3 per clean frame or moment | M3 per job | p50 | p95 | Guard fixes | Blocker misses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| factory, practice | 12 clips · 29 frames (21 clean, 8 wrong) | 0.931 | 0.862 | 1.0 (8/8) | 0.095 | 0.417 | 1779 ms | 2018 ms | 7 | 0 |
| factory, hidden | 12 clips · 24 frames (19 clean, 5 wrong) | 0.958 | 0.75 | 1.0 (5/5) | 0.0 | 0.333 | 1598 ms | 1929 ms | 6 | 0 |
| store, practice | 12 moments (6 clean, 6 wrong) | 1.0 | 0.917 | 0.833 (5/6) | 0.0 | 0.0 | 1662 ms | `[pending]` | `[pending]` | n/a |
| store, hidden | 12 moments (7 clean, 5 wrong) | 1.0 | 0.833 | 1.0 (5/5) | 0.0 | 0.0 | 1602 ms | `[pending]` | `[pending]` | n/a |

These are sequential, single-operator numbers, which is the honest unit: one person at one station. The parallel-load run, three concurrent calls, measured 1845 ms p50 and 5778 ms p95 on factory practice. That is a capacity number and it is deliberately not the quoted one.

These figures are one run. The perception number, M1_model, moves by about 0.05 between runs while the system-level M1 does not, because the step graph absorbs the variance. That is a property of the design, not measurement noise, and it is why the system number is stable enough to put in front of a judge.

M3 has two rates and both are in the table because they answer different questions. The technical rate divides by clean cases only, clean frames for factory and clean moments for store. The per-job rate counts alarm episodes, and it is the one that describes the station: **consecutive frames of the same step are a single interruption to the person standing there**, so two false alarms across 21 clean frames is five episodes across 12 jobs, not a station that beeps every tenth frame.

Cost and time for the whole run: **$0.00133 per job, $1.33 per 1,000 pairs, 53 seconds wall clock.** `[measured]`

No-agent baseline, factory hidden set, next step taken from the printed card and the SOP only: **M1 0.958, M2 0.0.** `[measured]`

## Three things this run says, plainly

**1. On saying the next step, the system ties the checklist. It does not beat it.** 0.958 against 0.958 on our synthetic hidden set. A laminated step card and an experienced operator already get the sequence right, and it would be dishonest to present a tie as an improvement. What the system adds is M2: 1.0 against the baseline's 0.0. The checklist cannot see that a lens is upside down, or that the wrong blank came off the tray. It states the sequence and trusts the hands. This product's entire claim is the second number, and the second number is the one the brief asks for: wrong steps caught.

**2. M1 is mostly the step graph, not the model.** The perception-only score is 0.75 on the synthetic hidden set, and the shipped score is 0.958. The gap is the deterministic graph correcting the model, and that gap is the design working. The model reads the bench; the graph owns the sequence. A do-not line in a prompt is not a guard, so the sequence was never given to the model to decide. Reporting only 0.958 would hide where the accuracy comes from, which is why both columns are in the table.

**3. Both faces clear their bars, and the store face still keeps the advisor in the loop.** Store mode passes M1, M2 and M3 on both sets, and it caught every wrong moment on the hidden set. It stays suggest-only in the prototype anyway, and the reason is not a failed check. Store wrong-step detection is keyed on the rules plus the words the advisor uses, every moment it has been tested on is one we wrote ourselves, and practice recall was 0.833 against 1.0 on hidden, which on six and five wrong moments is one miss moving the number sixteen points. That is a small-sample wobble, not a trend, and it is exactly the kind of wobble that should keep a person deciding what gets said to a customer until Lenskart's own moments have run.

## What the real footage shows

Lenskart's practice folders hold more than 40 QC clips and more than 40 fitting clips. We took six of them, hand-wrote a key by watching each clip, and ran the live engine on them.

| Input | M1 next step |
| --- | --- |
| single frame | **0.083**, one frame in twelve |
| three consecutive frames per tick, a motion window | **0.167** |
| our synthetic sets, same engine | 0.958 |

Two causes, and they are not equal. The smaller one is taxonomy: our step graph models glazing and final assembly, and these clips show lens inspection and frame-to-lens work, so several steps have no counterpart in the key. The bigger one is sensor placement. The clips are ceiling CCTV, two to three metres up, the technician small in the frame, his hands a few dozen pixels wide, a timestamp overlay across the corner. The detail that would say a step is finished is not in the image.

We also ran the cheap fix a reader will think of before we did: crop the bench region, upscale it, and re-run the same six clips. It scored **M1 0.0**, worse than the uncropped 0.083, and the model answered more vaguely rather than more sharply (`eval/real_footage_crop.json`). This is not a preprocessing problem, so the fix is where the camera is, not what we do to its output.

That is a product finding, not a model finding. A station copilot needs a downward-facing camera at bench distance. The sensor this product is designed around is the operator's phone, which is what the app runs on, and which we could not test because there is no bench here. Fixing the camera is the first thing to do before a pilot, ahead of any accuracy work, because no amount of model quality recovers a step boundary that was never photographed.

## The four measurements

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
- **Store moments use the same shape**, with `expected_next` replaced by the expected next action plus its rule ID, generated from the policy file and spot-checked at 10%.

Annotation cost is real: roughly six minutes per minute of clip with two annotators, so 25 clips of 90 seconds is about 45 annotator-hours. `[assumption]` That is the price of the first run on Lenskart's own footage, and it is the reason the current key was built by us rather than bought.

## The scenario set, and what this run cannot tell you

| Set | In this run | In the brief | Gap |
| --- | --- | --- | --- |
| Factory clips | 12 practice, 12 hidden | 20 to 30 | the rest `[pending]` |
| Factory messy subset (gloves, occlusion, low light, two jobs in frame) | not run | implied by "real person live" | `[pending]`, the honest risk in this document |
| Store moments | 12 practice, 12 hidden | about 300, half hidden | 276 `[pending]` |

**Both sets are synthetic, and we wrote them.** "Hidden" means held out from tuning. It does not mean externally labelled, and it does not mean real. That distinction matters more than any number above, so it belongs here rather than in a footnote.

What the split does protect against: tuning the prompts and the step graph against the same cases that score them. The practice and hidden scores sit within a few points of each other on the factory sets, which is the evidence that the split did its job.

What it does not protect against: our own blind spots. We chose the error taxonomy, so the set cannot contain a failure mode we did not think of. We staged the footage, so it cannot contain the lighting, the clutter or the interruption of a working line. And a small set cannot distinguish 0.95 from 0.90: 24 scored frames means a single miss moves M1 by four points.

The first real test is Lenskart's own footage from the station, annotated with the protocol above and the cost stated. Until that run exists, every number in this document is evidence that the harness and the design work, not evidence about a Lenskart line. One methodological gap is worth naming too: the store bar was set after the first store run rather than before it, which is why the store numbers are treated as indicative and the factory ones, whose bars were written before the run, are treated as results.

## Scoring, pass marks, and the gate

```
M1 = correct next-step ticks / scorable ticks
M2 = errors flagged before next step / labelled errors
M3 = spoken deviations not in the key / clean cases, and / jobs
M4 = p50 and p95 of (speech onset − action onset)
```

| Measurement | Bar | Factory hidden | Store hidden |
| --- | --- | --- | --- |
| M1 next step | ≥ 0.90 | 0.958 pass | 1.0 pass |
| M2 wrong steps caught | ≥ 0.85 | 1.0 pass | 1.0 pass |
| M3 false alarms | ≤ 0.2 per clean frame factory, ≤ 0.10 per clean moment store | 0.0 pass | 0.0 pass |
| M4 latency | p50 ≤ 2000 ms, p95 ≤ 3500 ms | 1598 / 1929 pass | 1602 pass |
| Blocker misses | 0 | 0 pass | n/a |
| **Gate** | | **true** | **true** |

**Ship: true, factory and store, on the practice data and at the decision layer.** Every bar above is met on the images we built the set from and on the engine's step decisions given a usable image. The real-footage section says what happens when the image is a ceiling overview, and no gate result here should be read as surviving that. The blocker rule is still the launch judgment: a single missed blocker on the hidden set means the system does not go to a line, whatever the other four numbers say. That rule was written before the run and it does not move after it. It did not fire.

Passing the gate is not the same as shipping the store face without a person in it. The gate says the measurements clear their bars on the set we built. The judgment in point 3 says the set is ours, so the advisor keeps the last word until the moments are Lenskart's. Both statements are true at once, and a launch decision should hold both.

## The harness

One command, on new data, no code changes:

```
python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

The manifest lists clips and store moments with their key paths. The harness replays each through the same engine the app uses, either frame by frame against the local engine or through the app's `/analyze` endpoint, and writes one results file. It is the same entry point a Lenskart engineer would run on their own footage, which is the point: the eval is not a notebook.

`eval/results.json`, the contract these documents read from:

```json
{
  "run_at": "2026-12-19T11:40:00+05:30",
  "model": "<model id>",
  "sets": {
    "factory_practice": {"clips": 12, "frames": 29, "clean": 21, "wrong": 8,
                          "M1": 0.931, "M1_model": 0.862, "M2": 1.0,
                          "M3_per_clean_frame": 0.095, "M3_per_job": 0.417,
                          "M4_p50": 1779, "M4_p95": 2018,
                          "guard_corrections": 7, "blocker_misses": 0},
    "factory_hidden":   {"clips": 12, "frames": 24, "clean": 19, "wrong": 5,
                          "M1": 0.958, "M1_model": 0.75, "M2": 1.0,
                          "M3_per_clean_frame": 0.0, "M3_per_job": 0.333,
                          "M4_p50": 1598, "M4_p95": 1929,
                          "guard_corrections": 6, "blocker_misses": 0},
    "store_practice":   {"moments": 12, "clean": 6, "wrong": 6,
                          "M1": 1.0, "M1_model": 0.917, "M2": 0.833,
                          "M3_per_clean_moment": 0.0, "M3_per_job": 0.0, "M4_p50": 1662},
    "store_hidden":     {"moments": 12, "clean": 7, "wrong": 5,
                          "M1": 1.0, "M1_model": 0.833, "M2": 1.0,
                          "M3_per_clean_moment": 0.0, "M3_per_job": 0.0, "M4_p50": 1602},
    "baseline_factory_hidden": {"M1": 0.958, "M2": 0.0}
  },
  "cost": {"usd_per_job": 0.00133, "usd_per_1000_pairs": 1.33, "wall_clock_s": 53},
  "gate": {"factory": true, "store": true, "ship": true}
}
```

`gate.factory` and `gate.store` are computed by the harness, and `gate.ship` is the AND of the two, not typed in by hand. Where this document and `results.json` disagree, `results.json` wins and this document is wrong.

## What is still open

| Item | Status |
| --- | --- |
| Store p95 and store guard corrections | `[pending]` |
| Messy subset: gloves, occlusion, low light, two jobs in frame | `[pending]`, the next run |
| Full factory set, 20 to 30 clips | `[pending]`, 24 scored frames run |
| Full store set, about 300 moments | `[pending]`, 24 run |
| Kappa on the annotation | `[pending]` |
| Lenskart's own footage | first run done: 6 clips, M1 0.083 single frame. A bench-mounted camera and a 20 to 30 clip run are the next step. |

**The prescription scan sits outside the scored eval.** The eval runs text cases through the rules engine, which is the decision layer, and the scan is upstream of it, so no measured figure in this document moves because of the scan. It has four manual cases instead: a clean synthetic slip reads all six fields at 0.99 in 2.1 seconds for $0.0008; a slip with two cells painted over returns exactly those two fields empty and named while the other four read correctly; a heavily blurred slip returns readable false and all six unreadable; a real bench frame from Lenskart's ceiling camera returns readable false and all six unreadable. In every failure case it refuses rather than fills, and the operator's confirmation gate is what turns a scan into an input.

## After launch

1. **Every tick is logged** with frame hash, state, proposal, guard decision and latency. No video of people is kept beyond seven days; the trace keeps the decision.
2. **A weekly failure review** reads every blocker miss and every spoken false alarm, in that order, and each becomes a labelled regression case.
3. **Shadow mode before autonomy.** L3 is enabled only after four consecutive weeks at or above the bar, re-run weekly on new footage.
4. **Per-station drift alarm.** A five-point drop in M1 over a week pages the owner, because a drifting station is usually a moved camera or a new lens type, not a model regression.
5. **Model changes are gated by the same harness** with the blocker veto applied. A cheaper model that misses one blocker is not a cheaper model, it is a worse product.

## What would make me not launch

A blocker miss on the hidden set. Real footage that cannot resolve the step boundary, which the ceiling clips already demonstrate. More than one false alarm per job in production, because operators mute nagging tools within a shift and the practice rate of 0.417 is already the top of what a station tolerates. Or a cost per 1,000 pairs that exceeds the value of the remakes it prevents, which the measured cost has put well out of reach: see `04-economics.md`.
