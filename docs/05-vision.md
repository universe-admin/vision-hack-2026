# P6 · Vision, roadmap and influence (2x)

## What the live prototype proves today (P5)

The prototype is scored live, on the judges' own cases, so this page only records what it claims and what it does not.

One web app, two modes, one engine. Factory mode takes a station camera feed, states the next step, and flags a wrong step before it completes. Store mode takes a prescription, the store's stock and the rules, and returns one next action with the rule it came from. The prototype runs in a phone browser and on a laptop, which is what a station and a counter actually have.

What it does not do is on the record: no job-record writes, no optical measurement, no multi-station view, no operator scoring. Those are named in the spec as later phases, not implied as done.

## Twelve months, in four moves

The path is not a feature list. It is a sequence of **who is accountable for a pair**, because that is what changes when a camera starts telling people what to do.

### Move 1 · Weeks 0 to 6: one station, one shift, measured

Two stations on one line, L1 autonomy, speaking the next step and flagging blockers, with the harness run weekly on that line's own footage. The gate to continue is the one in `03-evals.md`: M1 at 90%, M2 at 85%, M3 under 0.2 per clean frame, and a veto on any blocker miss. Nothing is bought until that gate passes, and the baseline error rate is measured in the same six weeks.

The 19 December runs did not clear the factory gate. Median across five runs: M1 0.875 against a 0.90 bar, M2 0.8 against 0.85, and one blocker tick undecided across ten runs, detected in some and missed in others on an identical model next step, so the gate is false and no station is piloted (`03-evals.md`). The store face passed every bar. That is why Move 1 below starts with the blocker and the camera rather than with a rollout, and why the store face is the part that can move first.

It also produced the finding that shapes Move 1. On six of Lenskart's own practice clips, filmed from ceiling CCTV, M1 fell to 0.083. So the first thing Move 1 buys is not accuracy work, it is a camera: a downward-facing phone at bench distance, which is the sensor this product is designed around.

**Who has to agree:** the line supervisor, because the camera sits in their station, and the quality lead, because the numbers come from their records.

### Move 2 · Months 2 to 5: the SOP becomes executable

The step graph stops being ours and becomes Lenskart's. Every lens and frame combination on the line gets a graph, authored by the process team in the same file format the guard already reads. From here the product is not a model that watches people, it is **the SOP running live**, and a process change ships as a data change on the same day instead of a retraining cycle.

This is the move that makes the product defensible, and it is the one most likely to be skipped, because it is process work rather than model work. If the process team does not adopt the graph, the product stays a demo with a good demo.

**Who has to agree:** the process and quality team, who own the SOP. Their incentive is real: today the SOP is a document nobody can prove was followed. After this it is a trace.

### Move 3 · Months 5 to 9: L3, the record refuses

Autonomy moves from "says" to "holds". The job record does not advance past a blocker until the deviation is cleared by a supervisor. The pair cannot be packed, which means a wrong pair cannot reach a store.

This is a management decision, not a technical one, and it should be sold as one: the system does not fire anyone, it makes the sign-off real. The evidence for it is a quarter of traces showing the model was right about blockers and quiet when it should be.

**Who has to agree:** plant leadership and quality, with the floor supervisor as the person whose judgment the system is backing rather than replacing.

### Move 4 · Months 9 to 12: the training system, and the counter

Two expansions, in this order.

**Training.** New hires run the same station with the same step graph, and the trace becomes the training record. Ramp time stops being folklore and becomes a measured curve, which is the second number in the brief. This is the cheapest expansion to sell, because it needs no new hardware and it makes the first ninety days of a hire visible.

**The counter.** Store mode, already built as the second face, goes to 50 stores. The rules file is the store's own policy, so a change in what to offer when a frame is out of stock is a data change, not a release. The measured outcome is out-of-stock recovery, not "assistant usage".

**The hardware face, later in the same year.** The same engine, the same step graph and the same guard run on a head-worn camera for field staff, where both hands are busy and there is no bench for a phone. It is not built, and nothing in this entry claims otherwise: the factory and store faces are the two that exist today. It follows rather than jumps because the hard part is already solved once, which is that the sequence lives in the graph and not in the model, so a new sensor changes the input and not the decision layer. And a head-worn camera at hand distance is exactly the sensor placement the ceiling footage showed we need, which is why it is the next move rather than a wish.

## The company-level case

The claim is narrow, because we have not been inside Lenskart and will not pretend to know what it already tracks. An error rate per 1,000 pairs almost certainly exists as a report. What does not exist, on the evidence of the brief asking for it, is a system that moves that number and can say which change moved it.

By month twelve the product is three things that follow from that gap:

1. **A measured error rate that moves, with attribution.** Every station produces a trace, so a fall in errors can be tied to a step, a station, a shift or a change in the SOP, rather than to a training day someone remembers.
2. **A ramp time that is a curve, not an anecdote.** Every new hire produces a trace, so training spend can be judged instead of assumed. This is the cheapest thing to buy and the easiest to defend in a budget review.
3. **An executable SOP.** The process lives in a file the floor runs. That is the precondition for any later automation on the line, because a robot arm cannot follow a PDF and it can follow a step graph.

The three buyers are different, and naming them is the point: plant operations owns the error rate, training owns the ramp, and whoever owns automation owns the SOP. The station copilot is the cheapest way to make Lenskart's assembly process machine-readable, and every later automation depends on that being done first.

## The four ways this fails

| Risk | Why it kills the product | What we do about it |
| --- | --- | --- |
| Operators mute it | A tool that is wrong once a minute is off by the second shift | M3 is a launch gate, not a metric; utterance budget per job |
| The SOP never lands in the graph | The product stays a demo with our seven steps, not Lenskart's forty | Move 2 is a deliverable with the process team's name on it, in month three |
| Camera fatigue and privacy | Staff read it as surveillance, and they are not wrong to ask | No person-level metrics, no frames stored past seven days, no scoring of operators, stated on the station screen |
| Model cost creeps | Cheap tier misses blockers, good tier costs more than the remakes | Blocker veto applies to model choice; cost per 1,000 pairs is a tracked number, not a one-time estimate |

## The answer to the hardest question

The question a Lenskart judge should ask is: **"why would an operator trust a camera over their own eyes?"**

The honest answer is that they should not, and the product does not ask them to. It does not see better than a trained optician. It remembers the sequence when someone is on their two-hundredth pair of a shift, it does not get tired at four in the afternoon, and it says the same thing to a new hire as it says to a twenty-year veteran. The camera is not a better pair of eyes. It is a second memory that never looks away, and it is checked against a deterministic step graph so it cannot invent a procedure.
