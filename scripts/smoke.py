#!/usr/bin/env python3
"""Smoke test for a deployed NextStep instance.

Usage:
    python3 scripts/smoke.py [base_url]

Default base_url is the live build. Exits 0 when every check passes, 1 otherwise,
so a deploy script can stop on a broken build. Standard library only.
"""
import base64
import json
import sys
import time
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://52.206.87.147.sslip.io").rstrip("/")
TIMEOUT = 45

# A blank grey JPEG: nothing a prescription reader can read. Used to prove the
# scan refuses rather than inventing values.
BLANK_JPEG = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAGQAlgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD1aiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//9k="

STORE_CASE = {
    "moment": "Rx checked, frame in stock, shopper ready to hear the price.",
    "rx": {"sph_right": -1.25, "cyl_right": -0.25, "axis_right": 75, "valid": True},
    "frame": {"name": "Lenskart Hustlr", "stock": 3, "price": 2400},
    "customer": {"budget_max": 3000},
    "budget": {"max": 3000},
    "quote": {"total": 2400},
}


def request(method, path, body=None, raw=None):
    url = BASE + path
    data = None
    headers = {}
    if raw is not None:
        data = raw.encode()
        headers["content-type"] = "application/json"
    elif body is not None:
        data = json.dumps(body).encode()
        headers["content-type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    started = time.time()
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as res:
            text = res.read().decode("utf-8", "replace")
            status = res.status
            ctype = res.headers.get("content-type", "")
    except urllib.error.HTTPError as e:
        text = e.read().decode("utf-8", "replace")
        status = e.code
        ctype = e.headers.get("content-type", "") if e.headers else ""
    elapsed = round((time.time() - started) * 1000)
    try:
        parsed = json.loads(text)
    except Exception:
        parsed = None
    return {"status": status, "text": text, "json": parsed, "ms": elapsed, "type": ctype}


RESULTS = []


REQUIRE_MODEL = "--require-model" in sys.argv


def check(name, fn):
    try:
        ok, detail = fn()
    except Exception as e:  # a check that throws is a failed check, not a crashed script
        ok, detail = False, "%s: %s" % (type(e).__name__, e)
    if ok is None and REQUIRE_MODEL:
        ok, detail = False, "skipped because the model was unavailable, and --require-model was given: " + detail
    RESULTS.append((name, ok, detail))
    label = "PASS  " if ok is True else ("SKIP  " if ok is None else "FAIL  ")
    print(label + name + " — " + detail)


def fell_back(j):
    """True when the app answered from the rulebook because the model could not be reached."""
    return "model_unavailable" in ((j or {}).get("guard") or []) or ((j or {}).get("model") == "rules_only")


def no_stack(r):
    return "stack" not in r["text"].lower() and "at Object." not in r["text"]


def c_health():
    r = request("GET", "/api/health")
    ok = r["status"] == 200 and isinstance(r["json"], dict) and r["json"].get("ok") is True
    return ok, "status %s, %s" % (r["status"], json.dumps(r["json"])[:120] if r["json"] else r["text"][:120])


def c_page():
    r = request("GET", "/")
    ok = r["status"] == 200 and "text/html" in r["type"] and "NextStep" in r["text"]
    return ok, "status %s, %s, %d bytes, has title" % (r["status"], r["type"], len(r["text"]))


def c_factory():
    r = request("POST", "/api/step", {
        "mode": "factory",
        "state": "Lens seated in the right rim, left lens still on the bench. Rim screw loose.",
        "history": [],
    })
    j = r["json"] or {}
    nxt = (j.get("next") or {}).get("step")
    if fell_back(j) and not nxt:
        return None, "model unavailable, app answered from the fallback (guard %s)" % j.get("guard")
    ok = r["status"] == 200 and bool(nxt) and no_stack(r)
    return ok, "status %s, next %s, %s ms" % (r["status"], nxt, r["ms"])


def c_store():
    r = request("POST", "/api/step", {"mode": "store", "case": STORE_CASE, "history": []})
    j = r["json"] or {}
    nxt = (j.get("next") or {}).get("step")
    if fell_back(j) and not nxt:
        return None, "model unavailable, store answered from the rules engine (guard %s)" % j.get("guard")
    ok = r["status"] == 200 and bool(nxt) and no_stack(r)
    return ok, "status %s, next %s, %s ms" % (r["status"], nxt, r["ms"])


def c_unconfirmed_refused():
    case = json.loads(json.dumps(STORE_CASE))
    case["rx"]["source"] = "scan"
    case["rx"]["confirmed"] = False
    r = request("POST", "/api/step", {"mode": "store", "case": case, "history": []})
    j = r["json"] or {}
    ok = r["status"] == 409 and j.get("error") == "rx_unconfirmed" and no_stack(r)
    return ok, "status %s, error %s" % (r["status"], j.get("error"))


def c_unconfirmed_confirmed_ok():
    case = json.loads(json.dumps(STORE_CASE))
    case["rx"]["source"] = "scan"
    case["rx"]["confirmed"] = True
    r = request("POST", "/api/step", {"mode": "store", "case": case, "history": []})
    j = r["json"] or {}
    if fell_back(j):
        return None, "model unavailable, fallback used"
    ok = r["status"] == 200 and bool((j.get("next") or {}).get("step"))
    return ok, "status %s, next %s" % (r["status"], (j.get("next") or {}).get("step"))


def c_minor():
    r = request("POST", "/api/step", {"mode": "store", "case": {
        "moment": "A 15 year old is at the counter alone.",
        "rx": {"valid": True},
        "frame": {"stock": 2, "price": 2500},
        "customer": {"age": 15},
    }, "history": []})
    j = r["json"] or {}
    step = (j.get("next") or {}).get("step")
    if fell_back(j) and step == "escalate_supervisor":
        return True, "status %s, next %s (answered from the rulebook, model unavailable)" % (r["status"], step)
    ok = r["status"] == 200 and step == "escalate_supervisor"
    return ok, "status %s, next %s" % (r["status"], step)


def c_scan_refusal():
    r = request("POST", "/api/scan-rx", {"image": {"data": BLANK_JPEG, "mime": "image/jpeg"}})
    j = r["json"] or {}
    if r["status"] == 502 or (j.get("error") or "").startswith("gemini"):
        return None, "model unavailable, scan refused with %s" % (j.get("error") or r["status"])
    fields = j.get("fields") or {}
    read_any = any((v or {}).get("status") == "read" for v in fields.values())
    ok = r["status"] == 200 and j.get("readable") is False and not read_any and no_stack(r)
    return ok, "status %s, readable %s, %d fields, none read: %s" % (r["status"], j.get("readable"), len(fields), not read_any)


def c_invalid_json():
    r = request("POST", "/api/step", raw="{not json")
    j = r["json"] or {}
    ok = r["status"] == 400 and j.get("error") == "invalid_json" and no_stack(r)
    return ok, "status %s, error %s" % (r["status"], j.get("error"))


def c_empty_body():
    r = request("POST", "/api/step", raw="{}")
    j = r["json"] or {}
    ok = r["status"] == 400 and j.get("error") == "bad_request" and no_stack(r)
    return ok, "status %s, error %s" % (r["status"], j.get("error"))


def c_no_case():
    r = request("POST", "/api/step", {"mode": "store"})
    j = r["json"] or {}
    ok = r["status"] == 400 and j.get("error") == "no_case" and no_stack(r)
    return ok, "status %s, error %s" % (r["status"], j.get("error"))


def c_missing_field_asks():
    r = request("POST", "/api/step", {"mode": "store", "case": {"moment": "customer just walked in"}, "history": []})
    j = r["json"] or {}
    if fell_back(j) and j.get("status") == "ask_case":
        return True, "status %s, ask_case (rulebook, model unavailable)" % r["status"]
    ok = r["status"] == 200 and j.get("status") == "ask_case" and bool(j.get("instruction"))
    return ok, "status %s, %s, asks: %s" % (r["status"], j.get("status"), (j.get("instruction") or "")[:60])


def c_watch_silent():
    r = request("POST", "/api/watch", {"image": {"data": BLANK_JPEG, "mime": "image/jpeg"}, "history": []})
    j = r["json"] or {}
    ok = r["status"] == 200 and j.get("status") in ("silent", "hold") and not j.get("spoken")
    return ok, "status %s, watch %s, spoken %r, reason %s" % (r["status"], j.get("status"), j.get("spoken"), j.get("reason"))


def c_watch_needs_image():
    r = request("POST", "/api/watch", {"history": []})
    j = r["json"] or {}
    ok = r["status"] == 400 and j.get("error") == "no_image"
    return ok, "status %s, error %s" % (r["status"], j.get("error"))


OUT_OF_ORDER_STATE = ("Out of order: the frame is already polished and in the case on the packing mat, and the "
                      "technician is writing the dispatch note. The job card was never scanned, the frame was "
                      "never inspected and the lens power was never checked.")


def c_out_of_order_flags():
    r = request("POST", "/api/step", {"mode": "factory", "state": OUT_OF_ORDER_STATE, "history": []})
    j = r["json"] or {}
    if fell_back(j):
        return None, "model unavailable, factory answered with ask_frame instead of inventing a step"
    wrong = (j.get("wrong") or {}).get("detected") is True
    ok = r["status"] == 200 and wrong
    return ok, "status %s, wrong %s, guard %s" % (r["status"], wrong, j.get("guard"))


CHECKS = [
    ("health answers", c_health),
    ("page serves the app", c_page),
    ("factory step returns a next step", c_factory),
    ("store step returns a next step", c_store),
    ("unconfirmed scan is refused by the server", c_unconfirmed_refused),
    ("confirmed scan is accepted", c_unconfirmed_confirmed_ok),
    ("minor escalates to the supervisor", c_minor),
    ("unreadable image is refused, nothing invented", c_scan_refusal),
    ("invalid JSON is a clean 400", c_invalid_json),
    ("empty body is a clean 400", c_empty_body),
    ("store with no case is a clean 400", c_no_case),
    ("missing fields are asked for, not answered", c_missing_field_asks),
    ("watch mode stays silent on an unreadable frame", c_watch_silent),
    ("watch mode refuses a request with no image", c_watch_needs_image),
    ("an out-of-order station state raises the wrong-step flag", c_out_of_order_flags),
]

print("NextStep smoke test against " + BASE)
for name, fn in CHECKS:
    check(name, fn)
failed = [n for n, ok, _ in RESULTS if ok is False]
skipped = [n for n, ok, _ in RESULTS if ok is None]
print("")
print("%d/%d passed, %d skipped (model unavailable)" % (len(RESULTS) - len(failed) - len(skipped), len(RESULTS), len(skipped)))
if failed:
    print("FAILED: " + "; ".join(failed))
    sys.exit(1)
print("SMOKE OK")
