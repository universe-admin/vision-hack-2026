# P3 · Evals, quality bar and launch judgment (4x)

**Position.** The eval set is the deliverable, not the appendix. The brief publishes four measurements and an answer key, so quality here is a number that can be argued with, and the launch decision is a rule written before the results came in.

Every figure below is tagged: `[measured]` comes from the run recorded in this document, `[assumption]` is a stated guess, `[pending]` is a gap. There are no Lenskart statistics in this document that did not come from the brief.

## The run

One harness run, 19 Dec 2026, live model, 12 clips per factory set at 24 ticks per clip, 12 moments per store set. Regenerate with:

```
python eval/run_eval.py --manifest data/manifest.json --out eval/results.json
```

| Set | Cases | M1 next step | M1_model (perception only) | M2 wrong steps caught | M3 false alarms | p50 | p95 | Guard corrections | Blocker misses |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| factory, practice | 12 clips × 24 ticks | 0.931 | 0.862 | 1.0 | 0.095 /min clean | 1845 ms | 5778 ms † | 7 | 0 |
| factory, hidden | 12 clips × 24 ticks | 0.958 | 0.792 | 1.0 | 0.0 /min clean | 1737 ms | 3130 ms | 6 | 0 |
| store, practice | 12 moments | 1.0 | 0.917 | 1.0 | 0.0 /clean moment | 1723 ms | `[pending]` | `[pending]` | n/a |
| store, hidden | 12 moments | 1.0 | 0.833 | 1.0 | 0.333 /clean moment | 1652 ms | `[pending]` | `[pending]` | n/a |

† the practice p95 was measured under three concurrent calls, which is a load number, not a single-user number. The single-user sequential p95 is `[pending]`; the hidden-set p95 of 3130 ms was taken with the same harness and is the number to quote for one operator at one station.

M3 denominators are clean cases only, not every case: clean frames for the factory rate, clean moments for store. The store hidden figure of 0.333 is two false alarms across six clean moments, which is a number a judge can check against the key.

Cost and time for the whole run: **$0.00133 per job, $1.33 per 1,000 pairs, 53 seconds wall clock.** `[measured]`

No-agent baseline, factory hidden set, next step taken from the printed card and the SOP only: **M1 0.958, M2 0.0.** `[measured]`

## Three things this run says, plainly

**1. On saying the next step, the system ties the checklist. It does not beat it.** 0.958 against 0.958 on the hidden set. A laminated step card and an experienced operator already get the sequence right, and it would be dishonest to present a tie as an improvement. What the system adds is M2: 1.0 against the baseline's 0.0. The checklist cannot see that a lens is upside down, or that the wrong blank came off the tray. It states the sequence and trusts the hands. This product's entire claim is the second number, and the second number is the one the brief asks for: wrong steps caught.

**2. M1 is mostly the step graph, not the model.** The perception-only score is 0.792 on the hidden set, and the shipped score is 0.958. The gap is the deterministic graph correcting the model, and that gap is the design working. The model reads the bench; the graph owns the sequence. A do-not line in a prompt is not a guard, so the sequence was never given to the model to decide. Reporting only 0.958 would hide where the accuracy comes from, which is why both columns are in the table.

**3. Store mode does not pass its own quality bar.** False alarms at 0.333 per clean moment on the hidden set means one in three clean counter moments draws a wrong suggestion: two false alarms across six clean moments. For an advisor in front of a customer that is expensive: each one costs twenty to thirty seconds of checking a rule that does not apply, and, worse, teaches them to stop reading the screen. The store bar was not written before this run, which is a real gap in this document; it is now set at 0.10 per clean moment. Store mode therefore ships suggest-only, with the advisor deciding, so a false alarm costs a glance rather than a wrong action to a customer, and direct guidance waits until that bar is met.

## The four measurements

| # | Measurement | Definition | Unit |
| --- | --- | --- | --- |
| M1 | Next step correct | the step the engine says next equals the answer key's step for that tick, within one tick of the action | % of scorable ticks |
| M1_model | Perception only | the same test on the model's own proposal, before the graph corrects it | % of scorable ticks |
| M2 | Wrong steps caught | of all labelled errors, the share flagged before the next step completed | recall |
| M3 | False alarms | deviations spoken that the key does not mark as errors, normalised by clean cases only: clean frames for factory, clean moments for store | per minute of clean frames, per clean moment |
| M4 | Action to instruction | first frame of the action to the start of the spoken instruction | p50 and p95, ms |

Two supporting numbers, because "without nagging" and the economics both need them: **utterances per job** and **cost per job**.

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

Annotation cost is real: roughly six minutes per minute of clip with two annotators, so 25 clips of 90 seconds is about 45 annotator-hours. `[assumption]` That is why the store key is generated from rules rather than hand-labelled from video.

## The scenario set, and what the current run does not cover

| Set | In this run | In the brief | Gap |
| --- | --- | --- | --- |
| Factory clips | 12 practice, 12 hidden | 20 to 30 | the rest `[pending]` |
| Factory messy subset (gloves, occlusion, low light, two jobs in frame) | not run | implied by "real person live" | `[pending]`, and the honest risk in this document |
| Store moments | 12 practice, 12 hidden | about 300, half hidden | 276 `[pending]` |

288 ticks per factory set is enough to prove the harness and the shape of the result. It is not enough to claim a production recall. M2 of 1.0 means **no labelled error was missed in this run**; the labelled error count is in `results.json` and a judge should read it before treating 1.0 as perfect recall. The messy subset is the next thing to run, because that is where a station tool actually lives.

## Scoring, pass marks, and the gate

```
M1 = correct next-step ticks / scorable ticks
M2 = errors flagged before next step / labelled errors
M3 = spoken deviations not in the key / minutes (factory) or moments (store)
M4 = p50 and p95 of (speech onset − action onset)
```

| Measurement | Bar | Factory hidden | Store hidden |
| --- | --- | --- | --- |
| M1 next step | ≥ 0.90 | 0.958 pass | 1.0 pass |
| M2 wrong steps caught | ≥ 0.85 | 1.0 pass | 1.0 pass |
| M3 false alarms | ≤ 0.2 /min of clean frames factory, ≤ 0.10 /clean moment store | 0.0 pass | 0.333 **fail** |
| M4 latency | p50 ≤ 2000 ms, p95 ≤ 3500 ms | 1737 / 3130 pass | 1652 pass |
| Blocker misses | 0 | 0 pass | n/a |
| **Gate** | | **ship to a pilot station** | **not yet** |

**The blocker rule is the launch judgment.** A single missed blocker on the hidden set means the system does not go to a line, whatever the other four numbers say. That rule was written before the run and it does not move after it.

So the verdict is split and it should be spoken that way: the factory face clears every bar on this footage and can go to a pilot station; the store face clears the accuracy and latency bars and fails on false alarms, so it stays a suggest-only tool until it does not.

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
    "factory_practice": {"clips": 12, "ticks": 288, "M1": 0.931, "M1_model": 0.862,
                          "M2": 1.0, "M3": 0.095, "M4_p50": 1845, "M4_p95": 5778,
                          "guard_corrections": 7, "blocker_misses": 0, "parallel_calls": 3},
    "factory_hidden":   {"clips": 12, "ticks": 288, "M1": 0.958, "M1_model": 0.792,
                          "M2": 1.0, "M3": 0.0, "M4_p50": 1737, "M4_p95": 3130,
                          "guard_corrections": 6, "blocker_misses": 0},
    "store_practice":   {"moments": 12, "M1": 1.0, "M1_model": 0.917, "M2": 1.0, "M3": 0.0},
    "store_hidden":     {"moments": 12, "M1": 1.0, "M1_model": 0.833, "M2": 1.0, "M3": 0.333},
    "baseline_factory_hidden": {"M1": 0.958, "M2": 0.0}
  },
  "cost": {"usd_per_job": 0.00133, "usd_per_1000_pairs": 1.33, "wall_clock_s": 53},
  "gate": {"factory": true, "store": false, "ship": false,
            "decided_by": "store M3 0.333 per clean moment against a 0.10 bar"}
}
```

`gate.factory` and `gate.store` are computed by the harness, and `gate.ship` is the AND of the two, not typed in by hand. `decided_by` names the condition that blocked the ship, so the file explains itself without this document. Where this document and `results.json` disagree, `results.json` wins and this document is wrong.

## What is still open

| Item | Status |
| --- | --- |
| Single-user sequential p95 (the 5778 ms is a three-call number) | `[pending]`, in progress |
| Messy subset: gloves, occlusion, low light, two jobs in frame | `[pending]` |
| Full store set, 300 moments | `[pending]`, 24 run |
| Full factory set, 20 to 30 clips | `[pending]`, 24 run |
| Kappa on the annotation | `[pending]` |
| Two small rule fixes the build is settling | will move the numbers slightly; regenerate, do not hand-edit |
| Lenskart's own footage | the first thing to run on arrival |

## After launch

1. **Every tick is logged** with frame hash, state, proposal, guard decision and latency. No video of people is kept beyond seven days; the trace keeps the decision.
2. **A weekly failure review** reads every blocker miss and every spoken false alarm, in that order, and each becomes a labelled regression case.
3. **Shadow mode before autonomy.** L3 is enabled only after four consecutive weeks at or above the bar, re-run weekly on new footage.
4. **Per-station drift alarm.** A five-point drop in M1 over a week pages the owner, because a drifting station is usually a moved camera or a new lens type, not a model regression.
5. **Model changes are gated by the same harness** with the blocker veto applied. A cheaper model that misses one blocker is not a cheaper model, it is a worse product.

## What would make me not launch

A blocker miss on the hidden set. M3 above 0.4 per minute even with good recall, because operators mute nagging tools within a shift. Or a cost per 1,000 pairs that exceeds the value of the remakes it prevents, which the measured cost has now put well out of reach: see `04-economics.md`.
