# P2 · Agent spec and autonomy design (4x)

**Shape.** One engine, two faces. The engine is a loop: perceive, update state, choose next step, validate against the job, speak. The factory face feeds it frames from a station camera. The store face feeds it a prescription, stock and rules. Everything downstream of state is shared, including the guard and the speech policy.

## The loop

```
frame ──► perception ──► state estimate ──► step planner ──► guard ──► speech
             │                 │                  │            │
        objects, hands,   job id, step id,   next step +   allow / block /
        card, tray,       confidence,        deviation     rewrite
        orientation       evidence                          │
                                                             ▼
                                                        trace log
```

One tick is one analysis of the current frame plus the last three seconds of context. The tick is the unit of cost, latency and measurement, which is why the eval harness in `03-evals.md` scores ticks rather than sessions.

### 1. What the model sees

- **The job record.** Structured, not an image: job ID, right and left prescription, lens type, index, coating, frame model and size, and the step graph for that combination. The model reads the job record as text. At the station it never reads the prescription off the printed card, because a misread number would be a silent, expensive error.
- **On the store face, a typed prescription or a scanned slip.** A photo of a slip returns strict JSON, sph, cyl and axis per eye, each field with its own confidence. The scan is a proposal, not an input: anything under 0.6 confidence or not visible comes back empty and named, nothing is guessed, and no scanned value reaches the rules engine until the operator confirms it.
- **The current frame**, downscaled to a working resolution, plus the previous frame when motion is detected. Two frames are enough to tell "reaching for the tray" from "holding the lens".
- **A camera at bench distance, looking down at the work.** This is a design input, not an implementation detail: on Lenskart's own ceiling CCTV clips the same engine scored M1 0.083, because the hands are a few dozen pixels wide and the step boundary is not in the image (`03-evals.md`). A ceiling overview is not the input this spec assumes.
- **Bench context.** Which tray is where for this job, captured once when the job card is scanned. This is the map that lets the model say "that is the left lens, not the right".
- **Its own recent output.** The last three utterances and the last deviation, so it does not repeat itself or contradict a step it just announced.
- **Nothing about the person.** No identity, no timing of the operator's movements beyond the step, no performance history.

### 2. What it outputs

Every tick returns one JSON object. Speech is a rendering of `say` and nothing else, so free text can never reach the floor.

```json
{
  "job_id": "J-10432",
  "step_id": "verify_lens_match",
  "next_step_id": "seat_lens",
  "say": "Both lenses match the card. Seat the right lens first.",
  "confidence": 0.91,
  "evidence": {"region": [412, 208, 190, 160], "note": "lens in right hand, coating side up"},
  "deviation": null,
  "silent_reason": null
}
```

A deviation carries type, severity and the step it belongs to:

```json
{"deviation": {"type": "wrong_blank", "severity": "blocker",
               "expected": "1.60 index right lens", "seen": "1.67 index tray 3",
               "undoable": true}}
```

Severity is fixed by the type, not chosen by the model. `blocker` types are the ones that cannot be undone after the next step: wrong blank, lens flipped, blocked to the wrong mark, pair packed before QC. `major` is a skipped check that can still be recovered. `minor` is everything else, and minor deviations are logged but not spoken.

### 3. The guard is not the model

The model proposes; a deterministic validator decides whether the floor hears it. The validator is a step graph in a JSON file per lens and frame type, authored from the SOP, and it runs in milliseconds without a model call. It blocks a proposal when:

- `next_step_id` is not reachable from the current `step_id` in the graph.
- A deviation is claimed without an evidence region, or with confidence below 0.75.
- A step is proposed as complete when the verification step for it has not run.
- The same deviation was spoken in the last 20 seconds (repeat suppression).
- The job record has no scanned card, so the graph is unknown. In that case the only allowed output is "scan the job card".

This is the answer to "a do-not line in a prompt is not a guard". The model cannot talk the station into skipping a step, because the sequence is not the model's to decide. It can only report where the job is on a sequence it did not write.

The guard is not decoration, and the eval shows both sides of it. Where the model's state disagrees with the record, the guard corrects it, and the shipped score is higher than the perception-only score in every run. Where the model's state agrees with the record, the guard has nothing to correct, and that is its blind spot: H03 tick 2 in `03-evals.md` is a case where the model reports the step the record already holds while the key says a step was planned and skipped. No code rule can see an intention, so the miss is a taxonomy and sensor question rather than a prompt one. A guard makes the sequence safe from the model. It does not make the model right.

**Safety precedence and the authority boundary.** The guard validates consistency with the configured SOP and the recorded state. It does not verify physical reality, lens identity, optical quality or operator intention, and H03 tick 2 is the proof of that boundary.

The following precedence is a release requirement, not a claim about behaviour the current prototype has been validated for:

| Condition | Required behaviour |
| --- | --- |
| Unknown job or invalid job record | suppress procedural instructions; ask for the job to be confirmed |
| Unverified or stale physical state | do not advance the state or assert the next physical action |
| Blocker with sufficient evidence | warn before ordinary next-step speech, and before any rate limiting |
| Previously announced blocker still unresolved | keep the warning visible; suppress the repeated speech without clearing the blocker |
| Insufficient evidence for a safety-critical call | ask the operator to verify; never say the work is correct |
| Verified state, no unresolved blocker | normal next-step speech |

Each row needs a regression case before release. The shipped prototype is advisory L2 and cannot physically stop an operator or hold a job record.

### 4. When it stays quiet

Silence is the default, and speaking is the exception. It speaks when:

- The step changes, once, with the next instruction.
- A deviation of `blocker` or `major` severity persists for two consecutive ticks.
- It is asked, by tap or by voice.

It stays quiet when:

- The operator is mid-motion inside the frame region. Announcing the next step while hands are inside the work is how a station tool becomes a nag.
- Confidence is below the speak threshold and the step has not changed.
- The same line was spoken in the last 20 seconds.
- The step has not changed and the last instruction is still on screen.

The rate limit is one utterance per six seconds and at most four per job unless a blocker fires. Every job ends with a count of utterances, and the eval reports utterances per job as a first-class number, because "without nagging" in the brief is a measurable thing.

### 5. Uncertainty

Three bands, three behaviours:

| Confidence | Behaviour | What the operator hears |
| --- | --- | --- |
| ≥ 0.85 | Assert the step or the deviation | the instruction |
| 0.60 to 0.85 | Ask for what it needs, do not guess | "Hold the lens up to the camera" |
| < 0.60 | Stay silent, log the tick as blind | nothing |

A blind tick is not a failure by itself. A blind tick that hides a blocker is, and the eval counts blocker misses separately for that reason.

The engine never guesses the identity of a lens it cannot read, never infers a prescription value, and never fills a missing job record. When the card is unreadable it says so once and stops, because a station that invents a job is worse than a station that is off.

### 6. Autonomy, and who is accountable

| Level | What the system does | Who is accountable | State today |
| --- | --- | --- | --- |
| L0 | Logs only, no speech | operator | available as a mode |
| L1 | Speaks the next step | operator | default on day one |
| L2 | Speaks and flags deviations | operator, supervisor reviews the log | the shipped prototype |
| L3 | Holds the job record until a blocker is resolved | supervisor | designed, not built |
| L4 | Holds the physical job at QC until verified | line supervisor | roadmap |

The prototype stops at L2 on purpose. L3 and above change who is accountable for a pair leaving the line, and that is a management decision inside Lenskart, not a product decision a hackathon team makes. The step graph is a foundation for higher autonomy, but L3 is not merely a configuration change: holding a job record needs integration with Lenskart's job system, authorised supervisor clearance, an auditable override and a defined recovery path. Those are release requirements, not capabilities of the shipped prototype.

### 7. Failure modes, and what the operator sees

| Failure | Detection | What happens |
| --- | --- | --- |
| Camera occluded or knocked | frame similarity near zero for 3 ticks | one line: "camera is blocked", then silence |
| Two jobs in frame | two job cards or two lens sets detected | asks which job, does not guess |
| Wrong card scanned | card job ID does not match the tray contents | blocker: "this card is for a different job" |
| Gloves or low light | confidence collapse across ticks | asks for the lens to be held up, then silence |
| Model service down | health check per tick | falls back to the step graph and the last known state, says "next step" only |

The deterministic graph stays available when perception fails, but graph availability is not evidence that the physical job state is known. The graph may show the configured procedure; it must not present an unverified next step as a live observation. Safe degradation means keeping useful manual functionality without pretending that perception succeeded.

When the model cannot be reached at all, the app says so and behaves like a degraded tool rather than a broken one. The store face answers from the rules engine alone, and the response carries a `model_unavailable` note so nobody mistakes a rule lookup for a model judgement. The factory face keeps the station-state picker working and asks for a frame instead of inventing a step. This is a fallback path, not a feature: it exists so the tool fails honestly, and every number in `03-evals.md` was measured with the live model, so the fallback is not part of those measurements.

### 8. Latency budget

The brief scores time from action to instruction, so the budget is explicit:

| Stage | Budget | Notes |
| --- | --- | --- |
| capture and downscale | 50 ms | on device |
| change detection | 20 ms | skips most ticks, which is also the cost control |
| model call | 900 ms | one image, small prompt |
| guard | 10 ms | local JSON graph |
| speech start | 300 ms | browser speech, preloaded |
| **budget, action to instruction** | **1.3 s p50, 2.5 s p95** | target is under 2 s |
| **measured, hidden set** | **1.76 s p50, 2.02 s p95** | `[measured]`, median across five runs, sequential, one operator |
| measured, three concurrent calls | 1.85 s p50, 5.78 s p95 | `[measured]`, a capacity number, deliberately not the quoted one |

Change detection is what makes this affordable. Most ticks are near-identical frames and never reach the model, so the cost per job is a fraction of frames times tokens.

### 9. Store face

No camera, same loop, different failure modes. Input is the prescription record, live stock for the store, and a rules file in which every rule has an ID and a severity.

**What comes in.** A typed prescription, or a photographed slip. The scan returns strict JSON, sph, cyl and axis per eye, each field with its own confidence. The scan is a proposal: anything under 0.6 confidence or not visible comes back empty and named, and the form shows scanned values amber and unconfirmed with **Get next step** disabled. The server also refuses a store request that arrives unconfirmed, so the gate is not only in the browser. Confirming turns the values green; editing any field flips it back to unconfirmed.

**How a step is chosen.** The planner reads the rules against the confirmed prescription and stock, and returns one next action plus the ID of the rule that produced it. Two rules can point in different directions, and the resolution is fixed rather than judged:

- **Hard rules beat stock rules.** A frame in stock in the right size triggers an offer, but a lens rule that cannot be satisfied blocks it. The engine returns the blocking rule and the action that resolves it, not the offer.
- **A missing input is asked for, not inferred.** No PD on the slip means no lens quote, whatever the stock says. The next action is to measure the PD, and the rule that held the action is named on screen.
- **A conflict with no resolution goes to the supervisor.** When two rules of the same severity collide, the engine returns `escalate_supervisor` with its reason, and no rule of its own. Deciding between two shoppers waiting on the same piece is a shop-floor judgement rather than a rules problem, so the engine's job is to name the collision and hand it up, not to settle it.

That last case is the store face's version of the guard's blind spot. The engine is allowed to be unsure; it is not allowed to be quietly wrong in front of a customer.

**What it has measured.** Hidden set: next step 1.0, wrong steps caught 1.0 (five of five). Practice set: next step 1.0, wrong steps caught 0.833 (five of six), which is why the advisor keeps the last word (`03-evals.md`). The scan is outside the scored eval and has four manual cases: clean slip all six fields at 0.99 in about two seconds for $0.0008, painted-over cells returned empty and named, blurred slip unreadable, ceiling bench frame unreadable.

**Autonomy.** L1, suggest only. The person across the counter is a customer, and the cost of a wrong sentence is not recoverable by an edit.

## What this spec does not include

Stock reservations, order creation, lab integration, operator scoring, and multi-station orchestration. Each is a different buyer and a different risk. They are named in `05-vision.md` as later phases, not pretended into the prototype.
