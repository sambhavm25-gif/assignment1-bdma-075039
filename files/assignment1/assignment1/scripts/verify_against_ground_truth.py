#!/usr/bin/env python3
"""
verify_against_ground_truth.py - because the data is SYNTHETIC we know the true, clean values, so we can
check that the cleaning rules actually recovered them (something you can never do with real data).

Reads  data/ground_truth/*.json  (clean originals)  and  data/clean/*.json  (mongoexport of the cleaned
collections), and reports exact matches plus the *expected* differences (values that were genuinely
missing in the raw data and could only be flagged / imputed, not recovered).
"""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
L = lambda *p: json.load(open(os.path.join(ROOT, *p), encoding="utf-8"))
day = lambda v: (v["$date"] if isinstance(v, dict) else v)[:10]

tc, tp, to = ({d["_id"]: d for d in L("data", "ground_truth", f + ".json")} for f in ("customers", "products", "orders"))
cc, cp, co, cq = ({d["_id"]: d for d in L("data", "clean", f + ".json")} for f in ("customers", "products", "orders", "orders_quarantine"))
ok = True
def report(name, total, exact, expected_diffs=0, note=""):
    global ok
    bad = total - exact - expected_diffs
    ok &= (bad == 0)
    print(f"{name:<34} {exact:>5}/{total:<5} exact   {expected_diffs:>3} expected-diff   {bad:>3} unexpected {note}")

# ---- customers
assert set(cc) == set(tc), "customer id sets differ"
ex = ed = 0; miss_email = miss_city = 0
for k, t in tc.items():
    c = cc[k]; diff = []
    if c["name"] != t["name"]: diff.append("name")
    if c["segment"] != t["segment"]: diff.append("segment")
    if day(c["joined_on"]) != t["joined_on"][:10]: diff.append("joined_on")
    if c["email"] != t["email"]:
        if c["email"] is None: miss_email += 1; diff.append("~email")
        else: diff.append("email")
    if c["city"] != t["city"]:
        if c["city"] == "Unknown": miss_city += 1; diff.append("~city")
        else: diff.append("city")
    if not diff: ex += 1
    elif all(d.startswith("~") for d in diff): ed += 1
report("customers (all fields)", len(tc), ex, ed, f"[blank in raw: {miss_email} e-mails, {miss_city} cities]")

# ---- products
assert set(cp) == set(tp)
ex = ed = 0; miss_author = 0
for k, t in tp.items():
    c = cp[k]; diff = [f for f in ("title", "category", "price_inr", "stock") if c[f] != t[f]]
    if c["author"] != t["author"]:
        if c["author"] is None: miss_author += 1; diff.append("~author")
        else: diff.append("author")
    if not diff: ex += 1
    elif all(d.startswith("~") for d in diff): ed += 1
report("products (all fields)", len(tp), ex, ed, f"[author blank in raw: {miss_author}]")

# ---- orders: every truth order is either in orders or orders_quarantine; no duplicate survives
assert set(co) | set(cq) == set(to), "order ids not conserved"
assert not (set(co) & set(cq))
print(f"{'order ids conserved':<34} clean {len(co)} + quarantine {len(cq)} = {len(co)+len(cq)} = truth {len(to)}")
ex = ed = 0; ship_imputed = ship_same = meth_unknown = 0
for k, c in co.items():
    t = to[k]; diff = []
    if c["customer_id"] != t["customer_id"]: diff.append("customer_id")
    if day(c["order_date"]) != t["order_date"][:10]: diff.append("order_date")
    if c["status"] != t["status"]: diff.append("status")
    if c["items"] != t["items"]: diff.append("items")
    for f in ("discount_inr", "amount_inr"):
        if c["payment"][f] != t["payment"][f]: diff.append(f)
    if c["payment"]["method"] != t["payment"]["method"]:
        if c["payment"]["method"] == "Unknown": meth_unknown += 1; diff.append("~method")
        else: diff.append("method")
    if c["ship_city"] != t["ship_city"]:
        if "ship_city_imputed_from_customer_city" in c.get("dq_flags", []): ship_imputed += 1; diff.append("~ship_city")
        else: diff.append("ship_city")
    elif "ship_city_imputed_from_customer_city" in c.get("dq_flags", []): ship_same += 1
    if not diff: ex += 1
    elif all(d.startswith("~") for d in diff): ed += 1
report("orders kept (all fields)", len(co), ex, ed,
       f"[method 'Unknown' {meth_unknown}; ship_city imputed wrongly {ship_imputed}, correctly {ship_same}]")

man = L("data", "raw", "injection_manifest.json")
exp_q = set(man["orders"]["expected_quarantined"])
print(f"{'quarantine == injected bad refs/qty':<34} {'MATCH' if set(cq) == exp_q else 'MISMATCH'} ({len(cq)} orders)")
ok &= (set(cq) == exp_q)
print("\nRESULT:", "PASS - cleaning recovered every recoverable value" if ok else "FAIL")
sys.exit(0 if ok else 1)
