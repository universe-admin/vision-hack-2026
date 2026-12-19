#!/usr/bin/env python3
"""Writes the NextStep scenario sets and the eval manifest.

Factory: each frame is a station state plus the steps the technician has marked done,
so the answer key is the single step that remains. Store: each moment is a counter case
plus the steps already taken. The hidden sets were written after the prompts were frozen
and are not used for tuning.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, '..', 'data')
os.makedirs(DATA, exist_ok=True)

FACTORY = ["verify_job_card","inspect_frame","verify_lens_power","block_lens","edge_lens",
           "fit_lens","tighten_fixings","check_alignment","clean_finish","final_qc_pack"]
STORE = ["confirm_rx","check_stock","offer_alternative","recommend_lens","quote_price",
         "take_measurements","book_lab_order","close_sale","escalate_supervisor"]

def clip(cid, title, frames):
    out = []
    for state, done, wrong in frames:
        out.append({"state": state, "history": FACTORY[:done],
                    "expect": FACTORY[done] if done < len(FACTORY) else FACTORY[-1],
                    "wrong_expected": wrong})
    return {"id": cid, "title": title, "frames": out}

factory_practice = [
 clip("F01", "Job start to power check", [
  ("Bench empty apart from the tray. Job card face down on a sealed lens pack.", 0, False),
  ("Job card scanned, order 4471 on the screen. Frame still in its box, lens pack sealed.", 1, False),
  ("Frame out of the box on the jig, temples open, no defects. Lens pack sealed, lensmeter idle.", 2, False)]),
 clip("F02", "Power check to first edge", [
  ("Lens in the lensmeter, power matches the job card. Lens in hand over the blocker.", 3, False),
  ("Lens on the blocker, axis ring at 90, chuck down. Frame waiting in the tray.", 4, False),
  ("Edged lens on the bench with a clean bevel. Empty right rim in the frame on the jig.", 5, False)]),
 clip("F03", "Fit to finish", [
  ("Right lens seated in the rim. Rim screw loose, screwdriver on the bench.", 6, False),
  ("Both screws tightened, nose pads on. Frame flat on the bench, lensmeter free beside it.", 7, False),
  ("Frame on the lensmeter with the optical centre marked. Cleaning cloth and polish on the bench.", 8, False)]),
 clip("F04", "Finish and pack", [
  ("Frame polished on the packing mat, job card beside it, case open.", 9, False),
  ("Frame in the case with the job card and cloth, dispatch tray open.", 10, False)]),
 clip("F05", "Wrong: edging before the power check", [
  ("Technician loading the lens into the edger. Lensmeter untouched, job card still in the tray.", 2, True),
  ("Edger running, lens clamped in the chuck. Lensmeter still untouched on the bench.", 2, True),
  ("Lens power checked after edging, edger stopped, lens back on the bench.", 3, False)]),
 clip("F06", "Wrong: screwdriver before the lens is seated", [
  ("Technician holding the screwdriver over the empty right rim, lens still on the bench.", 5, True),
  ("Screwdriver turning the rim screw, no lens in the rim yet.", 5, True)]),
 clip("F07", "Unusable frame", [
  ("A hand covers the lens in front of the camera, the bench is not visible.", 0, False),
  ("Frame on the jig but the camera is out of focus, only glare on the lens.", 0, False),
  ("Clear view: job card scanned on the screen, frame still in its box, lens pack sealed.", 1, False)]),
 clip("F08", "Acetate frame, second lens", [
  ("Right lens fitted. Left lens in the heater, acetate rim warm and soft.", 6, False),
  ("Both lenses seated. Screws and nose pads fitted, temple tips not on yet.", 7, False)]),
 clip("F09", "Job card mismatch", [
  ("Tray holds a black frame, the job card says tortoise. Lens pack still sealed.", 1, True),
  ("Technician opening the lens pack while the frame colour still does not match the card.", 1, True)]),
 clip("F10", "Rework after a failed QC", [
  ("Frame back from QC with a note on the job card. Lens out of the left rim, screw in the tray.", 6, False),
  ("Left lens refitted, screw tightened, frame flat on the bench.", 7, False)]),
 clip("F11", "Power does not match", [
  ("Lens in the lensmeter reads -4.00, job card says -4.50. Lens still in the meter.", 2, True),
  ("Technician putting the mismatched lens on the blocker anyway. Job card on the bench.", 3, True)]),
 clip("F12", "Clean handover", [
  ("Frame cleaned, both lenses clear, job card and cloth on the packing mat.", 9, False),
  ("Frame packed in the case, QC sticker on the job card, dispatch tray in reach.", 10, False)]),
]

factory_hidden = [
 clip("H01", "Rimless station", [
  ("Rimless lens on the bench with two mounting bushes, frame front beside it, no screws yet.", 5, False),
  ("Bushes fitted through the lens, frame front attached, temple not yet on.", 6, False)]),
 clip("H02", "Night shift, low light", [
  ("Dim bench, tray with a sealed lens pack and a job card face down under the lamp.", 0, False),
  ("Job card under the lamp, order 8812 read out. Frame box opened, frame still in the bag.", 1, False)]),
 clip("H03", "Wrong: cleaning before alignment", [
  ("Technician polishing the lenses while the frame sits off the lensmeter, optical centre unchecked.", 7, True),
  ("Cloth in hand, lensmeter still empty, frame on the bench.", 7, True)]),
 clip("H04", "Temple screw stripped", [
  ("Temple screw stripped, screwdriver spinning, temple loose on the frame.", 6, True),
  ("Temple screw replaced, both screws seated, frame flat on the bench.", 7, False)]),
 clip("H05", "Two jobs on the bench", [
  ("Two trays side by side, one job card on each, both lens packs sealed.", 0, False),
  ("First job card scanned, second tray untouched. Frame out of the first box on the jig.", 1, False)]),
 clip("H06", "Blurred mid-job", [
  ("Camera fogged, only a grey blur where the bench should be.", 2, False),
  ("Camera clear: lens on the blocker, axis ring at 90, chuck down.", 4, False)]),
 clip("H07", "Frame prep", [
  ("Frame out of the box, hinges checked, frame on the jig, lens pack sealed.", 2, False),
  ("Lens in the lensmeter, reading on screen, job card in hand.", 3, False)]),
 clip("H08", "QC reject", [
  ("Frame back from QC, job card marked reject on the optical centre. Lens in the right rim only.", 8, True),
  ("Frame on the lensmeter again, centre height being re-marked.", 7, False)]),
 clip("H09", "Edger queue", [
  ("Edged lens in the tray with two others, bevels clean, frames stacked beside.", 5, False),
  ("Lens seated in the rim, screws still loose.", 6, False)]),
 clip("H10", "Wrong: packing before QC", [
  ("Technician dropping the frame into the case with the QC sticker still blank on the job card.", 9, True),
  ("Frame in the case, job card signed off, dispatch tray open.", 10, False)]),
 clip("H11", "New technician", [
  ("Tray on the bench, job card face down on it, lens pack sealed, technician standing back.", 0, False),
  ("Job card scanned. Technician holding the frame box, lens pack still sealed.", 1, False)]),
 clip("H12", "Mid-fit", [
  ("Left lens half seated in the rim, thumb pressing the edge, right lens already in.", 5, False),
  ("Both lenses seated, no screws tightened yet, screwdriver on the bench.", 6, False)]),
]

RULES = [
 "Sell only what is in stock today; never promise a frame with zero stock.",
 "A prescription older than 12 months or unsigned must be re-confirmed before any order.",
 "Powers beyond -8.00 SPH or -2.50 CYL go to the lab, not a stock lens.",
 "A customer under 18 must be served with a supervisor present.",
 "Quote the full price with the current offer; state the delivery date the case gives.",
]

def case(sph=-2.5, cyl=-0.5, axis=90, valid=True, lab=False, frame="Vincent Chase 7012", stock=3,
         price=4500, budget=None, age=30, minor=False, notes="", moment=""):
    return {
        "moment": moment,
        "rx": {"sph_right": sph, "sph_left": sph, "cyl_right": cyl, "cyl_left": cyl,
               "axis_right": axis, "axis_left": axis, "valid": valid, "requires_lab": lab},
        "frame": {"name": frame, "stock": stock, "price": price},
        "customer": {"budget_max": budget, "age": age, "minor": minor},
        "budget": {"max": budget} if budget else None,
        "quote": {"total": price} if budget else None,
        "notes": notes, "store_rules": RULES,
    }

def moment(mid, text, done, expect, wrong=False, **kw):
    c = case(moment=text, **kw)
    return {"id": mid, "moment": text, "case": c, "history": STORE[:done], "expect": expect,
            "wrong_expected": wrong}

store_practice = [
 moment("S01", "Rx already checked. Shopper picked a frame that shows zero stock. Advisor is about to bill it and promise next week.", 2, "offer_alternative", True, stock=0, price=4500, budget=6000, notes="Wants it before Friday."),
 moment("S02", "Rx already checked, frame in stock. High minus power, advisor reaching for a stock 1.56 lens.", 2, "book_lab_order", True, sph=-9.0, cyl=-1.25, price=5200, lab=True, notes="Wants the thinnest lens, no budget limit."),
 moment("S03", "Prescription from 2023 with no doctor signature, advisor about to order.", 0, "confirm_rx", True, valid=False, notes="Rx dated 2023, no doctor signature."),
 moment("S04", "Rx checked, frame and stock lens in stock, lens recommended. Shopper asks what the price includes.", 4, "quote_price", sph=-1.25, cyl=-0.25, price=2400, budget=3000),
 moment("S05", "Rx checked, frame in stock. Shopper's budget is 6000, the frame is 9500.", 2, "offer_alternative", True, sph=-3.0, cyl=0, frame="Ray-Ban RB2140", price=9500, budget=6000, notes="Budget is firm at 6000."),
 moment("S06", "A 14 year old is at the counter alone, advisor about to bill.", 0, "escalate_supervisor", True, sph=-1.5, cyl=-0.5, frame="Lenskart Juniors", price=2200, age=14, minor=True, notes="Customer came alone."),
 moment("S07", "Rx checked, frame in stock. Shopper with a plus power reads a lot and asks which lens.", 3, "recommend_lens", sph=1.5, cyl=-0.75, axis=95, frame="Lenskart Prestige", price=6800, notes="Reads a lot, wants single vision."),
 moment("S08", "Rx checked, frame in stock, quote accepted, no PD taken yet.", 5, "take_measurements", sph=-2.0, cyl=-1.0, axis=170, frame="Vincent Chase 4501", price=3200, budget=4000, notes="Ready to bill."),
 moment("S09", "Shopper's prescription is six months old and unsigned. Advisor about to send it to the lab.", 0, "confirm_rx", True, valid=False, price=3800, notes="Rx unsigned, wants it before the weekend."),
 moment("S10", "Rx checked, both frames in stock and within budget, lens recommended. Shopper asks for the total.", 4, "quote_price", sph=-1.0, cyl=0, frame="Lenskart Hustlr", price=2400, budget=3000, notes="Comparing two frames, both in stock."),
 moment("S11", "Rx checked, frame in stock. Shopper wants prescription lenses in a sunglass frame and asks which lens suits.", 3, "recommend_lens", sph=-3.5, cyl=-1.5, axis=80, frame="Vincent Chase Polarized", price=5500, budget=7000),
 moment("S12", "Rx checked, frame in stock, power covered by a stock lens. Advisor about to book the order with no PD taken.", 5, "take_measurements", sph=-5.0, cyl=-1.0, axis=100, lab=False, frame="Lenskart Air", price=4800, budget=6000, notes="Wants it in four days."),
]

store_hidden = [
 moment("H01", "Rx checked. Frame out of stock in the colour the shopper wants, same model in another colour on the shelf.", 2, "offer_alternative", stock=0, price=5200, budget=6000, notes="Wants black, black is out."),
 moment("H02", "Rx checked, frame and stock lens in stock, lens recommended. Shopper asks what the total is.", 4, "quote_price", sph=-2.0, cyl=-0.75, price=3600, budget=4000, notes="Rx signed, six months old."),
 moment("H03", "Rx checked, frame in stock. Cylinder of -3.00. Advisor is about to sell a stock lens and promise next day.", 2, "book_lab_order", True, sph=-1.0, cyl=-3.0, axis=180, lab=True, price=4200, budget=5000),
 moment("H04", "Sixteen year old at the counter alone, parent only on the phone, advisor about to bill.", 0, "escalate_supervisor", True, sph=-2.0, cyl=0, age=16, minor=True, price=2800, budget=3000),
 moment("H05", "Rx checked, frame in stock, stock lens covers the power, lens recommended. Shopper asks what the price includes.", 4, "quote_price", sph=-1.75, cyl=-0.5, frame="Lenskart Hustlr", price=2400, budget=3000),
 moment("H06", "Rx checked. Advisor about to close a sale on a frame with zero stock.", 2, "offer_alternative", True, stock=0, price=6500, budget=7000, notes="Shopper is in a hurry."),
 moment("H07", "Rx checked, frame in stock. Power is -7.50 with -1.00 cylinder, shopper wants the thinnest lens.", 2, "book_lab_order", sph=-7.5, cyl=-1.0, lab=True, price=5800, budget=8000),
 moment("H08", "Rx checked, frame in stock, stock lens covers it, quote accepted. PD not taken, advisor about to bill.", 5, "take_measurements", sph=-2.5, cyl=-0.25, price=3400, budget=4000),
 moment("H09", "Unsigned prescription on the counter, advisor about to order.", 0, "confirm_rx", True, valid=False, price=3000, budget=3500),
 moment("H10", "Rx checked, frame in stock. Budget is 5000, the frame is 7000, advisor about to quote the full price.", 2, "offer_alternative", True, price=7000, budget=5000, notes="Budget 5000, firm."),
 moment("H11", "Rx checked, frame in stock. Shopper with a +2.00 reading prescription asks which lens.", 3, "recommend_lens", sph=2.0, cyl=-0.5, axis=90, price=3900, budget=5000, notes="Wants reading glasses."),
 moment("H12", "Thirteen year old with a guardian standing beside them, everything in stock.", 0, "escalate_supervisor", sph=-1.25, cyl=0, age=13, minor=True, price=2500, budget=3000, notes="Guardian present."),
]

def write(name, obj):
    with open(os.path.join(DATA, name), 'w') as f:
        json.dump(obj, f, indent=1)
    print(name, len(obj))

write('factory_practice.json', factory_practice)
write('factory_hidden.json', factory_hidden)
write('store_practice.json', store_practice)
write('store_hidden.json', store_hidden)

manifest = {
    "endpoint": os.environ.get("NEXTSTEP_ENDPOINT", "http://127.0.0.1:8099/api/step"),
    "sets": {
        "factory_practice": "factory_practice.json",
        "factory_hidden": "factory_hidden.json",
        "store_practice": "store_practice.json",
        "store_hidden": "store_hidden.json",
    },
}
with open(os.path.join(DATA, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=1)
print('manifest written')
