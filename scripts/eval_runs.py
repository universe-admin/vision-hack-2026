#!/usr/bin/env python3
"""Run the eval harness N times and write the median run.

    python3 scripts/eval_runs.py --manifest data/manifest.json --out eval/results.json --runs 5

Each run goes through eval/run_eval.py with one call in flight, so the latency
figures are what a single operator would see. The written file keeps the same
keys as a single run (the value is the median across runs) and adds a spread
object with the min and max of every metric, so nobody has to guess how steady
the number is. The gate is evaluated on the medians; runs_shipped says how many
of the individual runs would have passed on their own.
"""
import argparse
import json
import os
import statistics
import subprocess
import sys
import tempfile
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HARNESS = os.path.join(ROOT, "eval", "run_eval.py")
SETS = ["factory_practice", "factory_hidden", "store_practice", "store_hidden"]


def one_run(manifest, out_path):
    """One harness run. A run that dies (server restart, dropped call) is retried once,
    and a run that still writes nothing stops the whole thing instead of being skipped:
    a median over fewer runs than asked for would be a quieter claim than the truth."""
    last = None
    for attempt in range(2):
        subprocess.run([sys.executable, HARNESS, "--manifest", manifest, "--out", out_path, "--concurrency", "1"],
                       cwd=ROOT, check=False, stdout=subprocess.DEVNULL)
        if os.path.exists(out_path):
            try:
                return json.load(open(out_path))
            except Exception as e:
                last = e
        else:
            last = FileNotFoundError(out_path)
        os.path.exists(out_path) and os.remove(out_path)
        print("run failed (%s), retrying" % last, flush=True)
    raise SystemExit("harness run failed twice: %s" % last)


def numeric(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def median(values):
    vals = [v for v in values if numeric(v)]
    return round(statistics.median(vals), 4) if vals else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="data/manifest.json")
    ap.add_argument("--out", default="eval/results.json")
    ap.add_argument("--runs", type=int, default=5)
    args = ap.parse_args()
    started = time.time()
    runs = []
    tmpdir = tempfile.mkdtemp(prefix="nextstep-eval-")
    # keep every finished run on disk beside the output, so a sandbox restart or a crash
    # can never take a completed measurement with it
    keep = os.path.join(os.path.dirname(os.path.abspath(args.out)), "runs")
    os.makedirs(keep, exist_ok=True)
    for i in range(args.runs):
        path = os.path.join(tmpdir, "run-%d.json" % (i + 1))
        runs.append(one_run(args.manifest, path))
        try:
            with open(path) as f:
                data = f.read()
            with open(os.path.join(keep, os.path.basename(args.out).replace(".json", "") + "-run-%d.json" % (i + 1)), "w") as f:
                f.write(data)
        except Exception as e:
            print("could not persist run %d: %s" % (i + 1, e), flush=True)
        print("run %d/%d done" % (i + 1, args.runs), flush=True)
    wall = round(time.time() - started, 1)

    sets, spread = {}, {}
    for name in SETS:
        rows = [r["sets"][name] for r in runs if name in r.get("sets", {})]
        if not rows:
            continue
        med, sp = {}, {}
        for key in rows[0]:
            vals = [row.get(key) for row in rows]
            if numeric(rows[0][key]) or any(numeric(v) for v in vals):
                med[key] = median(vals)
                nums = [v for v in vals if numeric(v)]
                sp[key] = {"min": min(nums) if nums else None, "max": max(nums) if nums else None}
            else:
                med[key] = rows[0][key]
        sets[name] = med
        spread[name] = sp

    costs = [r.get("cost", {}) for r in runs]
    usd_per_job = median([c.get("usd_per_job") for c in costs])
    cost = {
        "usd_per_job": usd_per_job,
        "usd_per_1000_pairs": round(usd_per_job * 1000, 4) if usd_per_job is not None else None,
        "wall_clock_s": median([c.get("wall_clock_s") for c in costs]),
        "note": "median of %d runs, one call in flight; wall_clock_s is one run of the harness" % len(runs),
    }
    spread["cost"] = {
        "usd_per_job": {"min": min(c.get("usd_per_job") for c in costs), "max": max(c.get("usd_per_job") for c in costs)},
        "wall_clock_s": {"min": min(c.get("wall_clock_s") for c in costs), "max": max(c.get("wall_clock_s") for c in costs)},
    }

    fh, sh = sets.get("factory_hidden", {}), sets.get("store_hidden", {})
    gate = {
        "M1_factory_hidden": (fh.get("M1") or 0) >= 0.80,
        "M2_factory_hidden": (fh.get("M2") if fh.get("M2") is not None else 0) >= 0.70,
        "M3_factory_hidden": (fh.get("M3") if fh.get("M3") is not None else 1) <= 0.15,
        "M4_p95_factory_hidden": (fh.get("M4_p95") or 99) <= 2500,
        "M1_store_hidden": (sh.get("M1") or 0) >= 0.80,
        "blocker_misses_zero": (fh.get("blocker_misses") or 0) == 0,
    }
    gate["factory"] = all(gate[k] for k in ("M1_factory_hidden", "M2_factory_hidden", "M3_factory_hidden",
                                            "M4_p95_factory_hidden", "blocker_misses_zero"))
    gate["M3_store_hidden"] = (sh.get("M3") if sh.get("M3") is not None else 1) <= 0.10
    gate["store"] = bool(gate["M1_store_hidden"] and gate["M3_store_hidden"])
    gate["ship"] = gate["factory"] and gate["store"]
    shipped = sum(1 for r in runs if (r.get("gate") or {}).get("ship") is True)
    misses = [r["sets"]["factory_hidden"].get("blocker_misses") for r in runs if "factory_hidden" in r.get("sets", {})]
    gate["runs"] = len(runs)
    gate["runs_shipped"] = shipped
    gate["runs_with_a_blocker_miss"] = sum(1 for m in misses if (m or 0) > 0)

    out = {
        "runs": len(runs),
        "note": "each figure is the median of %d sequential runs of eval/run_eval.py, one call in flight; "
                "spread holds the min and max across those runs; the gate is evaluated on the medians" % len(runs),
        "sets": sets,
        "spread": spread,
        "cost": cost,
        "gate": gate,
        "baseline": runs[0].get("baseline", {}),
        "run": {"at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "endpoint": runs[0].get("run", {}).get("endpoint"),
                "model": runs[0].get("run", {}).get("model"), "runs": len(runs), "seconds_total": wall},
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps({"sets": sets, "cost": cost, "gate": gate}, indent=1))
    return 0 if gate["ship"] else 1


if __name__ == "__main__":
    sys.exit(main())
