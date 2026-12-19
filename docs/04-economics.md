# P4 · Business outcome and unit economics (4x)

**The two numbers the brief asks for.** Assembly errors per 1,000 pairs, and time to train new staff. This section prices the product against both, and states the point at which it stops being worth buying.

Prices in rupees at ₹83 to the dollar. Tags as before: `[measured]` from the harness run, `[assumption]` a stated guess, `[pending]` a gap.

## Cost per pair, measured

The harness reports the real token cost of one job end to end, median across five runs: **$0.0014 per job, which is ₹0.12 per pair, and $1.40 per 1,000 pairs.** `[measured]`

That is fourteen times below the estimate this document carried before the run, which assumed 30 model calls per job at a mid-tier price. Fewer ticks reach the model than assumed, and the model is cheaper per token than the estimate. The estimate was wrong and the measured number replaces it; the arithmetic below uses the measured figure only.

| Line | Value | Basis |
| --- | --- | --- |
| Model cost per pair | ₹0.12 | `[measured]` |
| Model cost per 1,000 pairs | ₹116 | `[measured]` |
| Pairs per station per shift | 150 | `[assumption]` |
| Model cost per station per day | ₹17 | 150 × ₹0.12 |

Hardware, if a station has no tablet today:

| Item | Cost | Amortised per working day |
| --- | --- | --- |
| 10-inch tablet, ₹25,000 over 24 months | ₹25,000 | ₹40 |
| Bench mount and cable, ₹1,500 | ₹1,500 | ₹2 |
| **Device per station per day** | | **₹42** |

## Cost per station per day

| Line | Value |
| --- | --- |
| Model (150 pairs) | ₹17 |
| Device | ₹42 |
| Network and misc | ₹5 |
| **Per station per day** | **₹64 ≈ $0.77** |
| **Per station per month (26 days)** | **₹1,664** |
| **Per station per year (312 days)** | **₹19,968** |

**Cost per 1,000 pairs inspected**, including the device share: **₹429 ≈ $5.17.** `[measured]` for the inference part, `[assumption]` for the device and the 150-pair day.

For scale: one assembler's fully loaded day is on the order of ₹1,500 to ₹2,000 `[assumption]`. The product costs about 4% of a person-day per station and does not replace the person. That is the right frame for a copilot; comparing it to headcount is the wrong one.

The device is now the largest line in the cost. If stations already have a tablet, the station cost drops from ₹64 to ₹22 a day, and cost per 1,000 pairs drops from ₹429 to ₹149.

## Value: errors per 1,000 pairs

The camera sees identity, orientation and sequence errors. Call that **40% of all assembly errors** `[assumption]`. The measured catch rate on that visible class is **M2 = 0.8 on our synthetic hidden set** `[measured]`, median across five runs on 24 scored frames. So the modelled share of all assembly errors prevented is **32%**, and this document holds the target at 30% until the catch rate is confirmed on more footage.

That 40% assumes a camera that can see the work. On Lenskart's own ceiling CCTV clips the engine scored M1 0.083, so the value table below holds only for a bench-mounted camera at working distance (`03-evals.md`, real footage). On ceiling footage the arithmetic does not apply at all, which is the strongest financial argument for fixing the sensor first: the entire return depends on it.

Cost of one reworked pair, fully loaded: **₹450** `[assumption]`, range ₹300 to ₹900. That is lens, labour, logistics and the store's time to recover, and it is the number most worth getting from Lenskart in week one.

Value per 1,000 pairs = baseline errors × 0.32 × ₹450 = baseline errors × ₹144.

| Baseline errors per 1,000 pairs | Value prevented | Cost per 1,000 pairs | Net |
| --- | --- | --- | --- |
| 4 | ₹576 | ₹429 | +₹147 |
| 8 | ₹1,152 | ₹429 | +₹723 |
| 12 | ₹1,728 | ₹429 | +₹1,299 |
| 16 | ₹2,304 | ₹429 | +₹1,875 |
| 20 | ₹2,880 | ₹429 | +₹2,451 |

**Break-even baseline error rate** = cost per 1,000 pairs ÷ (₹450 × 0.32) = **2.98 errors per 1,000 pairs.**

One condition sits above all of this arithmetic: the product has to ship. It currently does not, because the hidden set has a missed blocker (`03-evals.md`). A cheaper mistake catcher that misses a blocker has no unit economics, because there is no unit.

That is a low bar. Almost any line with a rework rate above a quarter of a percent clears it, and it is the measured cost that makes the case, not an optimistic model. The sensitivity that matters now is not price, it is the visible share: if only 25% of assembly errors are visible to a station camera rather than 40%, break-even rises to 4.8 per 1,000, and the case still clears.

Which brings the honest caveat with it: this table is only as good as two numbers Lenskart owns and we do not, the baseline error rate and the cost of a rework. `[pending]` Both are one afternoon of records.

## Value: time to train new staff

This is the second number in the brief, and it does not depend on the error rate at all.

| Line | Value | Basis |
| --- | --- | --- |
| Ramp today | 6 weeks to independent work | `[assumption]` |
| Ramp with a station that states the sequence | 4 weeks | `[assumption]` |
| Days saved per hire | 12 working days | 2 weeks × 6 days |
| Cost of a supervised trainee day | ₹2,000 | `[assumption]`, wages plus supervisor time |
| **Value per hire** | **₹24,000** | 12 × ₹2,000 |
| Hires per year, one plant | 20 | `[assumption]` |
| **Value per plant per year** | **₹4,80,000** | |
| Cost of 10 stations for a year | ₹1,99,680 | ₹19,968 × 10 |
| **Net per plant, year one** | **+₹2,80,320**, before any remake saving | |

The training case is also the one that compounds: every new hire is trained against the same standard, and the standard lives in the step graph rather than in whoever is on the floor that week. The graph is also what makes the ramp measurable at all, which is the only way the second number in the brief stops being folklore.

## Store face

Cost per store per day: about **150 counter moments** `[assumption]` at the measured unit cost of one analysis is **₹17 per store per day**, ₹440 a month. That is not a cost line, it is a rounding error, which is why the store face is worth piloting rather than dropping.

Value: out-of-stock moments. If a store hits six a day `[assumption]` and the next-best-action recovers one sale in seven, that is about 0.9 recovered pairs a day. At an average pair of ₹4,000 and a 60% gross margin `[assumption]`, that is roughly **₹2,100 of gross margin per store per day** against ₹17 of cost. The ratio is enormous, which is exactly why the number has to be measured in a pilot rather than believed from a spreadsheet. `[pending]`

The conservative version, if recovery is one sale in twenty-one, is one recovered pair every three and a half days, about ₹690 of gross margin a day. The case survives a large error in that assumption.

What it has not survived yet is contact with real moments. Store recall was 0.833 on the practice set against 1.0 on hidden, five of six wrong moments against five of five, and every moment so far is one we wrote ourselves. That is why the advisor keeps the last word and why the recovery rate above is an assumption to test in a pilot rather than a number to bank.

## The cost of nagging

False alarms are an economic line, not only a quality line, and the number that matters is episodes per job rather than frames. Consecutive frames of one step are a single interruption to the person at the station, so a per-frame rate overstates what an operator feels.

On the factory floor the practice set produced **0.417 alarm episodes per job**, one every two to three pairs, and the hidden set **0.333**, one every three. The hidden set's clean frames produced none at all. At twenty to thirty seconds of checking an episode, that is roughly ten seconds of operator time per pair at the practice rate and less at the hidden one, which is inside what a station tolerates. The per-clean-frame rate of 0.095 is the technical version of the same fact: use it to compare models, not to imagine a shift.

Store produced **no false alarms on either set**, so the counter costs nothing in interruptions today. The store risk runs the other way, a missed wrong step rather than a wrong suggestion, which is why recall there is watched more closely than precision, and why a person still says the sentence out loud.

## What would change the answer

| If this is true | Then |
| --- | --- |
| Baseline is under 3 errors per 1,000 pairs | the factory case does not clear on remakes; sell it as a training tool and price it per hire |
| A reworked pair costs more than ₹900 | the case clears at any plausible baseline |
| Only a quarter of errors are camera-visible | break-even rises to 4.8 per 1,000; still clears on any normal line |
| Stations already have tablets | station cost drops to ₹22 a day, cost per 1,000 pairs to ₹149 |
| Store recall on Lenskart's own moments lands well below 1.0 | the advisor's last word is doing real work; price the pilot on advisor time, not on recovered margin |

## What we would do first, with Lenskart's data

1. Pull 30 days of QC and rework records: error rate per 1,000 pairs, by type, by station, by shift. One analyst, one afternoon, and it settles the break-even question.
2. Time five new hires to independent work from the training log. That is the second number in the brief and it is already recorded somewhere.
3. Run the harness on 20 of Lenskart's own clips before buying anything. If M2 is under 0.85 on their footage, the product is not ready and the spend should not start.
