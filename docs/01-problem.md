# P1 · Customer problem and JTBD insight (4x)

**One line.** NextStep tests whether camera-assisted procedural guidance at glazing and final fit can reduce avoidable assembly errors and shorten the time a new operator needs to work independently, without replacing optical QC or moving accountability away from the operator.

## The station, and the specific failure it removes

The station is **glazing and final fit** in a Lenskart assembly line: the point where a cut lens goes into a frame and the pair is checked before it leaves for the store.

The job runs on a job card: job ID, right and left prescription, lens type (single vision or progressive), index, coating, frame model and size, and the step sequence for that lens and frame combination. A competent operator holds that whole sequence in their head and checks the card at each hand-off. A new operator does not, and neither does an experienced one on their two-hundredth pair of the shift.

### Jobs to be done

| User | Situation | Job to be done | Evidence of success |
| --- | --- | --- | --- |
| New assembler | an unfamiliar lens and frame procedure | know the next correct action without interrupting a supervisor | time to independent work |
| Experienced assembler | a familiar procedure, interrupted | recover the correct job state and avoid a sequence or identity slip | assembly errors per 1,000 pairs |
| Line supervisor | supporting operators while holding throughput | see when assistance is needed without adding interruptions | error rate, alarm episodes per job, training time |
| Quality lead | deciding a pair may leave the station | keep QC authority while catching recoverable deviations earlier | verified reduction in rework, with QC unchanged |
| Store advisor | the customer's first choice is unavailable or incompatible | find an eligible alternative and explain it from policy | correct next action, time to serve, out-of-stock recovery |

The brief validates that assembly errors and training time matter. These user-level jobs, their frequency and their relative weight are hypotheses, because no floor observation or operator interview has been done.

The following are candidate error classes for camera-assisted detection, subject to validation against Lenskart's SOP, its rework records and what a bench camera can actually observe:

| Failure | What it looks like | Where it surfaces today |
| --- | --- | --- |
| Wrong blank picked | lens from the wrong tray: index or coating or left/right mismatch | after edging, or at store fit |
| Lens flipped | antireflective side facing the eye, or nasal and temporal swapped | at store fit, or at the customer |
| Blocked to the wrong mark | lens on the blocker before the layout is confirmed | after edging, unrecoverable |
| Step skipped | lens seated before the verification pass | QC, or not at all |
| Pair packed early | job closed before the QC scan | store, as a return |

The product's job is narrow on purpose: **catch the wrong step before the work moves on, and say the next step without being asked.** It does not measure optical power, and it does not replace the QC instruments. A phone camera at a metre cannot read axis to a tenth of a degree, and claiming otherwise would be the first thing a Lenskart judge pulls apart.

## What the AI takes on, and what it refuses

NextStep takes on three parts of the job:

1. **State.** Which step is this job on, right now, from what is in the operator's hands and on the bench.
2. **Next step.** One instruction, under two seconds, in the order the job card defines.
3. **Deviation.** A wrong object, a wrong orientation, or a skipped step, flagged while the step can still be undone.

It refuses three things: judging optical quality, writing to the job record, and anything about the person's performance. The last one is a design choice, not a limitation. A station that scores its operator stops being used by the second shift.

It does read a prescription slip on the store face, because a slip is printed text rather than an assembly state, and those are different problems with different failure modes. What it will not do is turn a scan into a decision. Every field comes back with its own confidence, anything under 0.6 or not visible comes back empty and named, and no scanned value reaches the rules engine until the operator confirms it.

The measured refusals, on the deployed app: on a slip with two cells painted over, exactly those two fields came back empty and named while the other four read correctly; on a heavily blurred slip, readable came back false and all six fields unreadable with nothing filled; on a real bench frame from Lenskart's ceiling camera, readable came back false and all six unreadable. A clean slip reads all six fields at 0.99 in 2.1 seconds for $0.0008, and a mildly blurred one also claimed 0.99 and was right, so the confidence is not a blur meter. What it reliably does is refuse when the digits are not there, and the operator's confirmation is the safeguard that catches the rest.

## Evidence

What we have:

- **Lenskart's own brief** names the two numbers this has to move: assembly errors per 1,000 pairs, and time to train new staff. That is the buyer telling us what they measure, which is stronger evidence than any interview we could run in a day.
- **Lenskart's PM rubric** frames the work as autonomous PODs, and scores the live prototype on whether it handles the judges' own cases. So the product has to be a station tool, not a demo flow.
- **The sequence itself is standard.** Glazing is a fixed, ordered procedure per lens and frame type, which is exactly the shape a step model and a deterministic guard can hold.

What we do not have, and will not pretend to:

- The **current error rate per 1,000 pairs** at any Lenskart line. `[pending]` This is the first data pull in week one.
- The **current ramp time** for a new assembler, in days to independent work. `[pending]`
- The **written SOP** and its step names. The app ships with a seven-step graph we authored; Lenskart's own SOP replaces it without code changes.
- Any floor observation. We built on the brief, not on a site visit.

## The number it moves

| Metric | Today | Target after two quarters | Status |
| --- | --- | --- | --- |
| Assembly errors per 1,000 pairs | `[pending]` measured in week 1 | 30% lower than baseline | catch rate measured, baseline still pending |
| Time to train a new assembler | `[assumption]` six weeks to independent work | four weeks | assumption, both ends |

The catch rate is no longer a guess. On our synthetic hidden set, median across five runs, the system caught four of every five labelled wrong steps: M2 = 0.8, and it missed one blocker in every run (`03-evals.md`). What is still an assumption is the size of the class the camera can see: identity, orientation and sequence errors as 40% of all assembly errors. At a measured catch rate of 0.8 and a 40% visible share, the modelled reduction is 32%, which is close to the 30% target and not yet evidence for it. The missed blocker is the harder fact: a product that lets a wrong pair through is not a product a plant manager buys, whatever the average says.

There is a harder limit, and it is about the camera rather than the model. On six of Lenskart's own practice clips, filmed from ceiling CCTV two to three metres up, the same engine scored M1 0.083, one frame in twelve, rising to 0.167 with a three-frame motion window. The hands are a few dozen pixels wide and the step boundary is not in the image. That is why this product specifies a downward-facing camera at bench distance, on the operator's phone, and it is the first thing to fix before a pilot.

## The store face

The same engine, no camera. A counter assistant has a prescription, the store's stock and a rule book, and has to pick the next right step when the obvious one is blocked: the frame is out of stock, the prescription is outside what the frame can carry, the lens needs a lab order, the prescription slip is missing a PD. Today that decision depends on who is on the floor. NextStep Counter takes the prescription, live stock and the rules and returns one next action with the rule that produced it, and the advisor says it, or does not.

It is measured, and it passes. On the hidden set, next step 1.0 and wrong steps caught 1.0, five of five. On the practice set, next step 1.0 and wrong steps caught 0.833, five of six, which is the one number in the store face that keeps a person in the loop (`03-evals.md`). The prescription scan reads all six fields at 0.99 confidence in about two seconds for $0.0008 a slip, and when the digits are not there it refuses rather than fills: two painted-over cells came back empty and named while the other four read correctly, and a blurred slip and a real ceiling-camera bench frame both came back unreadable with nothing filled.

One worked conflict, because this is where a rules product either earns trust or loses it. A customer picks a frame that is in stock in the right size, so the stock rule says offer it today. The prescription has no PD recorded, and the lens rule says a lens order cannot be quoted without one. The hard rule wins: the engine will not name a next step until the PD is in, and it tells the advisor which rule held the action, so the next move is "measure the PD", not "guess and quote". That is the difference between a rule book on a shelf and a rule book in the loop.

## Why this problem, for this entrant

The entrant is a solo AI product manager. The scored artefacts are the spec, the eval set and the numbers, and the prototype has to survive judges bringing their own cases. Track 07 is the only brief in the set where the scoring rubric is published as four named measurements with an answer key, which means the quality bar can be designed rather than asserted. That is the whole reason to pick it.

## What would make me drop this

If week one shows the error rate is below two per 1,000 pairs, the factory case does not clear its own break-even (see `04-economics.md`) and the product should not ship as an error catcher. It would still have a training case, but that is a different product with a different buyer, and it should be sold as one.
