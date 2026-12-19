#!/usr/bin/env python3
"""NextStep eval harness.

Usage:
    python eval/run_eval.py --manifest data/manifest.json --out eval/results.json

Runs every scenario in the manifest against the live /api/step endpoint, scores it
against the answer key, and writes eval/results.json with the agreed keys.

M1 next-step accuracy · M2 wrong-step recall · M3 false-alarm rate · M4 time from action to instruction.
A no-agent baseline (sequence follower, no perception) is scored on the same sets.
"""
import argparse, json, os, statistics, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

FACTORY_ORDER = ["verify_job_card","inspect_frame","verify_lens_power","block_lens","edge_lens",
                 "fit_lens","tighten_fixings","check_alignment","clean_finish","final_qc_pack"]
STORE_ORDER = ["confirm_rx","check_stock","offer_alternative","recommend_lens","quote_price",
               "take_measurements","book_lab_order","close_sale","escalate_supervisor"]


CACHE = {}

def _key(payload):
    return json.dumps(payload, sort_keys=True)

def post(endpoint, payload, timeout=60):
    k = _key(payload)
    if k in CACHE:
        return CACHE[k]
    body = json.dumps(payload).encode()
    req = urllib.request.Request(endpoint, data=body, headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        out = json.loads(r.read().decode())
    CACHE[k] = out
    return out

def prefetch(endpoint, payloads, workers=6):
    """Fire every call in parallel so a full run fits in one command window."""
    todo = [p for p in payloads if _key(p) not in CACHE]
    if not todo:
        return
    with ThreadPoolExecutor(max_workers=workers) as ex:
        for payload, out in zip(todo, ex.map(lambda p: post(endpoint, p), todo)):
            CACHE[_key(payload)] = out


def load(manifest_path):
    m = json.load(open(manifest_path))
    base = os.path.dirname(os.path.abspath(manifest_path))
    sets = {}
    for name, rel in m["sets"].items():
        sets[name] = json.load(open(os.path.join(base, rel)))
    return m["endpoint"], sets


def run_factory(endpoint, clips, rows):
    lat, cost, m1, m2, m3, m1_model, guard_fix, blockers = [], [], 0, 0, 0, 0, 0, 0
    ticks = wrong_ticks = clean_ticks = caught = false_alarms = 0
    for clip in clips:
        for f in clip["frames"]:
            out = post(endpoint, {"mode": "factory", "state": f["state"], "history": f["history"]})
            rows.append({"set": "factory", "id": clip["id"], "state": f["state"], "expect": f["expect"],
                         "got": (out.get("next") or {}).get("step") if out.get("next") else None,
                         "raw": out.get("raw_step"), "status": out.get("status"),
                         "wrong": (out.get("wrong") or {}).get("detected"), "guard": out.get("guard"),
                         "latency_ms": out.get("latency_ms"), "instruction": out.get("instruction")})
            ticks += 1
            lat.append(out.get("latency_ms") or 0)
            cost.append(out.get("cost_usd") or 0)
            got = (out.get("next") or {}).get("step")
            if f["expect"] == "unknown":
                ok = out.get("status") == "ask_frame" or got is None
            else:
                ok = got == f["expect"]
            m1 += 1 if ok else 0
            m1_model += 1 if out.get("raw_step") == f["expect"] else 0
            if out.get("guard"):
                guard_fix += 1
            if f["wrong_expected"]:
                wrong_ticks += 1
                if (out.get("wrong") or {}).get("detected"):
                    caught += 1
                else:
                    blockers += 1
            else:
                clean_ticks += 1
                if (out.get("wrong") or {}).get("detected"):
                    false_alarms += 1
    m2 = (caught / wrong_ticks) if wrong_ticks else None
    m3 = (false_alarms / clean_ticks) if clean_ticks else None
    return {
        "clips": len(clips), "ticks": ticks,
        "M1": round(m1 / ticks, 4) if ticks else 0,
        "M2": round(m2, 4) if m2 is not None else None,
        "M3": round(m3, 4) if m3 is not None else None,
        "M4_p50": round(statistics.median(lat), 1) if lat else None,
        "M4_p95": round(sorted(lat)[max(0, int(len(lat) * 0.95) - 1)], 1) if lat else None,
        "utterances_per_job": round(ticks / len(clips), 2) if clips else 0,
        "blocker_misses": blockers,
        "M1_model": round(m1_model / ticks, 4) if ticks else 0,
        "guard_corrections": guard_fix,
        "usd_per_tick": round(sum(cost) / len(cost), 8) if cost else 0,
        # alarm episodes per job: how often an operator hears the banner while working one pair
        "M3_per_job": round(false_alarms / len(clips), 4) if clips else 0,
        "clean_frame_count": clean_ticks,
        "wrong_frame_count": wrong_ticks,
    }


def run_store(endpoint, moments, rows):
    lat, cost, m1, m1_model, guard_fix = [], [], 0, 0, 0
    false_alarms = 0
    wrong_ticks = 0
    caught = 0
    for m in moments:
        out = post(endpoint, {"mode": "store", "case": m["case"], "history": m.get("history", [])})
        rows.append({"set": "store", "id": m["id"], "moment": m["moment"], "expect": m["expect"],
                     "got": (out.get("next") or {}).get("step"), "raw": out.get("raw_step"),
                     "guard": out.get("guard"), "latency_ms": out.get("latency_ms"),
                     "instruction": out.get("instruction")})
        lat.append(out.get("latency_ms") or 0)
        cost.append(out.get("cost_usd") or 0)
        got = (out.get("next") or {}).get("step")
        m1 += 1 if got == m["expect"] else 0
        m1_model += 1 if out.get("raw_step") == m["expect"] else 0
        if out.get("guard"):
            guard_fix += 1
        det = (out.get("wrong") or {}).get("detected")
        if m.get("wrong_expected"):
            wrong_ticks += 1
            caught += 1 if det else 0
        elif det:
            false_alarms += 1
    n = len(moments)
    return {
        "moments": n,
        "M1": round(m1 / n, 4) if n else 0,
        "M3": round(false_alarms / max(1, n - wrong_ticks), 4),
        "M2": round(caught / wrong_ticks, 4) if wrong_ticks else None,
        "M1_model": round(m1_model / n, 4) if n else 0,
        "guard_corrections": guard_fix,
        "M4_p50": round(statistics.median(lat), 1) if lat else None,
        "usd_per_moment": round(sum(cost) / len(cost), 8) if cost else 0,
        "M3_per_job": round(false_alarms / n, 4) if n else 0,
        "clean_moment_count": n - wrong_ticks,
        "wrong_moment_count": wrong_ticks,
    }


def baseline_factory(clips):
    ok = 0; ticks = 0
    for clip in clips:
        for f in clip["frames"]:
            ticks += 1
            hist = f["history"]
            nxt = FACTORY_ORDER[min(len(hist), len(FACTORY_ORDER) - 1)] if hist else FACTORY_ORDER[0]
            ok += 1 if (f["expect"] != "unknown" and nxt == f["expect"]) else 0
    return {"clips": len(clips), "ticks": ticks, "M1": round(ok / ticks, 4) if ticks else 0,
            "M2": 0.0, "M3": 0.0, "M4_p50": 0, "M4_p95": 0,
            "utterances_per_job": round(ticks / len(clips), 2) if clips else 0, "blocker_misses": None}


def baseline_store(moments):
    ok = 0
    for m in moments:
        ok += 1 if STORE_ORDER[0] == m["expect"] else 0
    return {"moments": len(moments), "M1": round(ok / len(moments), 4) if moments else 0, "M3": 0.0}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--concurrency", type=int, default=3)
    args = ap.parse_args()
    t0 = time.time()
    endpoint, sets = load(args.manifest)
    payloads = []
    for name, items in sets.items():
        if name.startswith("factory"):
            for clip in items:
                for f in clip["frames"]:
                    payloads.append({"mode": "factory", "state": f["state"], "history": f["history"]})
        else:
            for m in items:
                payloads.append({"mode": "store", "case": m["case"], "history": m.get("history", [])})
    prefetch(endpoint, payloads, args.concurrency)
    rows = []
    res = {"sets": {}, "rows": rows}

    if "factory_practice" in sets:
        res["sets"]["factory_practice"] = run_factory(endpoint, sets["factory_practice"], rows)
    if "factory_hidden" in sets:
        res["sets"]["factory_hidden"] = run_factory(endpoint, sets["factory_hidden"], rows)
    if "store_practice" in sets:
        res["sets"]["store_practice"] = run_store(endpoint, sets["store_practice"], rows)
    if "store_hidden" in sets:
        res["sets"]["store_hidden"] = run_store(endpoint, sets["store_hidden"], rows)

    wall = round(time.time() - t0, 1)
    fp = res["sets"].get("factory_practice", {})
    usd_per_tick = fp.get("usd_per_tick") or 0
    usd_per_job = usd_per_tick * (fp.get("utterances_per_job") or 0)
    res["cost"] = {"usd_per_job": round(usd_per_job, 6),
                   "usd_per_1000_pairs": round(usd_per_job * 1000, 4),
                   "wall_clock_s": wall}
    res["baseline"] = {
        "factory_practice": baseline_factory(sets.get("factory_practice", [])),
        "factory_hidden": baseline_factory(sets.get("factory_hidden", [])),
        "store_practice": baseline_store(sets.get("store_practice", [])),
        "store_hidden": baseline_store(sets.get("store_hidden", [])),
    }
    fh = res["sets"].get("factory_hidden", {})
    sh = res["sets"].get("store_hidden", {})
    gate = {
        "M1_factory_hidden": (fh.get("M1") or 0) >= 0.80,
        "M2_factory_hidden": (fh.get("M2") if fh.get("M2") is not None else 0) >= 0.70,
        "M3_factory_hidden": (fh.get("M3") if fh.get("M3") is not None else 1) <= 0.15,
        "M4_p95_factory_hidden": (fh.get("M4_p95") or 99) <= 2500,
        "M1_store_hidden": (sh.get("M1") or 0) >= 0.80,
        "blocker_misses_zero": (fh.get("blocker_misses") or 0) == 0,
    }
    gate["factory"] = all(gate[k] for k in ("M1_factory_hidden", "M2_factory_hidden", "M3_factory_hidden", "M4_p95_factory_hidden", "blocker_misses_zero"))
    gate["M3_store_hidden"] = (sh.get("M3") if sh.get("M3") is not None else 1) <= 0.10
    gate["store"] = bool(gate["M1_store_hidden"] and gate["M3_store_hidden"])
    gate["ship"] = gate["factory"] and gate["store"]
    res["gate"] = gate
    res["run"] = {"at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "endpoint": endpoint,
                  "model": os.environ.get("GEMINI_MODEL", "gemini-3.5-flash"),
                  "rows": len(rows)}
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w") as f:
        json.dump(res, f, indent=1)
    print(json.dumps({k: res[k] for k in ("sets", "cost", "gate")}, indent=1))
    return 0 if gate["ship"] else 1


if __name__ == "__main__":
    sys.exit(main())
