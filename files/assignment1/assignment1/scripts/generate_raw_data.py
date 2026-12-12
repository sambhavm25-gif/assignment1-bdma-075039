#!/usr/bin/env python3
"""
generate_raw_data.py  -  Assignment 1 (BDMA): synthetic dataset generator.

Domain : "PageTurn", a fictional Indian online bookstore.
Output : data/raw/{customers,products,orders}.json         (deliberately DIRTY, what gets loaded)
         data/raw/injection_manifest.json                   (what was injected, for reconciliation)
         data/ground_truth/{customers,products,orders}.json (the CLEAN originals, for verification)

EVERYTHING here is synthetic. Names, e-mails (example.com), titles and authors are randomly
generated; any resemblance to real people or books is coincidental. The generator is fully
deterministic (fixed seed) so the same files are produced on every run.

Generation rules (the "data generation rules" the assignment asks to document):
  * 300 customers, 60 products, 1,500 orders (clean ground truth).
  * Orders span 2025-01-01 .. 2026-11-30 (extract date 2026-11-30). An order is never earlier than
    the customer's joined_on date.
  * 1-4 distinct products per order, quantity 1-3, unit_price = product price at order time.
  * 30% of orders use a coupon: discount = 5-15% of the subtotal (rounded to whole rupees).
  * payment.amount_inr = subtotal - discount.
  * Orders in the last 5 days of the extract are still Placed/Shipped.
Then a controlled set of data-quality problems is injected into the RAW copy (see the manifest).
"""
import copy
import datetime as dt
import json
import os
import random
from collections import Counter

SEED = 20261212
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RAW_DIR = os.path.join(ROOT, "data", "raw")
TRUTH_DIR = os.path.join(ROOT, "data", "ground_truth")

EXTRACT_DATE = dt.date(2026, 11, 30)
ORDER_START = dt.date(2025, 1, 1)

CITIES = ["Delhi", "Mumbai", "Bengaluru", "Chennai", "Hyderabad", "Kolkata", "Pune",
          "Ahmedabad", "Jaipur", "Lucknow"]
CITY_W = [18, 16, 16, 9, 10, 8, 8, 6, 5, 4]
CITY_VARIANTS = {
    "Delhi": ["New Delhi", "delhi", " Delhi", "DELHI"],
    "Mumbai": ["Bombay", "mumbai", "MUMBAI "],
    "Bengaluru": ["Bangalore", "BENGALURU", "bengaluru"],
    "Chennai": ["chennai", "Madras"],
    "Hyderabad": ["hyderabad", "HYDERABAD"],
    "Kolkata": ["Calcutta", "kolkata"],
    "Pune": ["pune", "PUNE"],
    "Ahmedabad": ["ahmedabad", "Ahmedabad "],
    "Jaipur": ["jaipur"],
    "Lucknow": ["lucknow"],
}
SEGMENT_VARIANTS = {"Regular": ["regular", "REGULAR"], "Premium": ["premium", "PREMIUM", "Premium "]}
CATEGORIES = ["Fiction", "Non-Fiction", "Academic", "Children", "Self-Help"]
CAT_PRICE = {"Fiction": (199, 599), "Non-Fiction": (299, 799), "Academic": (499, 1499),
             "Children": (149, 449), "Self-Help": (249, 599)}
CAT_VARIANTS = {
    "Fiction": ["fiction", "Fictoin", "FICTION"],
    "Non-Fiction": ["Non Fiction", "nonfiction", "non-fiction"],
    "Academic": ["academic", "Academics"],
    "Children": ["children", "Children's", "Kids"],
    "Self-Help": ["Self Help", "self-help", "selfhelp"],
}
STATUSES = ["Placed", "Shipped", "Delivered", "Cancelled", "Returned"]
STATUS_VARIANTS = {"Delivered": ["delivered", "DELIVERED"], "Cancelled": ["canceled", "CANCELLED", "Canceled"],
                   "Returned": ["returned", "RETURNED"], "Shipped": ["shipped"], "Placed": ["placed"]}
METHODS = ["UPI", "Credit Card", "Debit Card", "Net Banking", "COD"]
METHOD_W = [45, 18, 15, 7, 15]
METHOD_VARIANTS = {"UPI": ["upi", "Upi"], "Credit Card": ["credit card", "CC"], "Debit Card": ["debit card"],
                   "Net Banking": ["netbanking", "Internet Banking"], "COD": ["cod", "Cash on Delivery"]}

FIRST = ["Aarav", "Vihaan", "Ananya", "Diya", "Rohan", "Priya", "Kabir", "Ishita", "Arjun", "Meera",
         "Neha", "Rahul", "Sanya", "Aditya", "Kavya", "Nikhil", "Pooja", "Siddharth", "Riya", "Varun"]
LAST = ["Sharma", "Verma", "Iyer", "Nair", "Reddy", "Gupta", "Mehta", "Khan", "Singh", "Das",
        "Patel", "Joshi", "Kapoor", "Bose", "Menon", "Chopra", "Malhotra", "Rao", "Banerjee", "Saxena"]
ADJ = ["Silent", "Crimson", "Hidden", "Golden", "Broken", "Distant", "Midnight", "Electric", "Quiet",
       "Wandering", "Burning", "Paper", "Glass", "Iron", "Hollow", "Bright", "Lost", "Last", "Secret", "Northern"]
NOUN = ["River", "Garden", "Empire", "Compass", "Orchard", "Harbour", "Lantern", "Mirror", "Season",
        "Thread", "Atlas", "Signal", "Harvest", "Ledger", "Theorem", "Voyage", "Archive", "Meadow",
        "Circuit", "Echo"]

MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fmt_date(rng, d):
    """Return the date as text in one of three formats (the raw data mixes formats)."""
    r = rng.random()
    if r < 0.70:
        return d.strftime("%Y-%m-%d")          # ISO
    if r < 0.85:
        return d.strftime("%d/%m/%Y")          # DD/MM/YYYY
    return "%02d-%s-%d" % (d.day, MON[d.month - 1], d.year)  # DD-Mon-YYYY


def main():
    rng = random.Random(SEED)
    os.makedirs(RAW_DIR, exist_ok=True)
    os.makedirs(TRUTH_DIR, exist_ok=True)

    # ------------------------------------------------------------------ CLEAN GROUND TRUTH
    customers = []
    used_emails = set()
    for i in range(1, 301):
        while True:
            f, l = rng.choice(FIRST), rng.choice(LAST)
            email = "%s.%s%d@example.com" % (f.lower(), l.lower(), rng.randint(1, 99))
            if email not in used_emails:
                used_emails.add(email)
                break
        joined = dt.date(2023, 1, 1) + dt.timedelta(days=rng.randint(0, (dt.date(2026, 9, 30) - dt.date(2023, 1, 1)).days))
        customers.append({
            "_id": "C%04d" % i, "name": "%s %s" % (f, l), "email": email,
            "city": rng.choices(CITIES, CITY_W)[0], "joined_on": joined,
            "segment": "Premium" if rng.random() < 0.2 else "Regular",
        })
    cust_by_id = {c["_id"]: c for c in customers}

    pairs = set()
    while len(pairs) < 60:
        pairs.add((rng.choice(ADJ), rng.choice(NOUN)))
    pairs = sorted(pairs)
    rng.shuffle(pairs)
    products = []
    for i, (a, n) in enumerate(pairs, start=1):
        cat = rng.choice(CATEGORIES)
        lo, hi = CAT_PRICE[cat]
        price = int(round(rng.randint(lo, hi) / 10.0) * 10 - 1)
        products.append({
            "_id": "P%03d" % i, "title": "The %s %s" % (a, n), "author": "%s %s" % (rng.choice(FIRST), rng.choice(LAST)),
            "category": cat, "price_inr": price, "stock": rng.randint(0, 200),
        })
    prod_by_id = {p["_id"]: p for p in products}
    prod_w = [1.0 / (k + 3) for k in range(len(products))]  # a few best-sellers

    cust_w = [rng.choice([1, 1, 1, 2, 3, 5]) for _ in customers]
    orders = []
    n = 0
    while n < 1500:
        c = rng.choices(customers, cust_w)[0]
        start = max(c["joined_on"], ORDER_START)
        if start > EXTRACT_DATE:
            continue
        od = start + dt.timedelta(days=rng.randint(0, (EXTRACT_DATE - start).days))
        n += 1
        k = rng.choices([1, 2, 3, 4], [50, 30, 15, 5])[0]
        chosen = []
        while len(chosen) < k:
            p = rng.choices(products, prod_w)[0]
            if p["_id"] not in [x["_id"] for x in chosen]:
                chosen.append(p)
        items = [{"product_id": p["_id"], "qty": rng.choices([1, 2, 3], [70, 22, 8])[0], "unit_price": p["price_inr"]}
                 for p in chosen]
        subtotal = sum(i["qty"] * i["unit_price"] for i in items)
        discount = int(round(subtotal * rng.randint(5, 15) / 100.0)) if rng.random() < 0.30 else 0
        if od > EXTRACT_DATE - dt.timedelta(days=5):
            status = rng.choices(["Placed", "Shipped"], [40, 60])[0]
        else:
            status = rng.choices(["Delivered", "Cancelled", "Returned"], [85, 8, 7])[0]
        orders.append({
            "_id": "O%05d" % n, "customer_id": c["_id"], "order_date": od, "status": status,
            "ship_city": c["city"] if rng.random() < 0.88 else rng.choices(CITIES, CITY_W)[0],
            "items": items,
            "payment": {"method": rng.choices(METHODS, METHOD_W)[0], "discount_inr": discount,
                        "amount_inr": subtotal - discount},
        })

    # ------------------------------------------------------------------ PLAN THE INJECTIONS
    manifest = {"seed": SEED, "note": "Counts of problems injected into the RAW copy. Used only to reconcile the cleaning log."}
    orders_by_cust = {}
    for idx, o in enumerate(orders):
        orders_by_cust.setdefault(o["customer_id"], []).append(idx)

    # (a) 12 duplicate customer records (same person, new id, e-mail written differently)
    multi = [c["_id"] for c in customers if len(orders_by_cust.get(c["_id"], [])) >= 2]
    rng.shuffle(multi)
    dup_origs = multi[:12]
    # (b) 5 customers whose joined_on is later than their first order (data-entry error)
    fix_custs = multi[12:17]
    for cid in fix_custs:  # make truth joined_on equal the first order date, so the repair is exactly recoverable
        first = min(orders[i]["order_date"] for i in orders_by_cust[cid])
        cust_by_id[cid]["joined_on"] = first

    raw_customers = [copy.deepcopy(c) for c in customers]
    raw_orders = [copy.deepcopy(o) for o in orders]

    pool = [i for i, o in enumerate(orders) if o["customer_id"] not in fix_custs]
    rng.shuffle(pool)

    dup_map = {}
    reassigned = []
    for j, oc in enumerate(dup_origs):
        did = "C%04d" % (301 + j)
        dup_map[did] = oc
        d = copy.deepcopy(cust_by_id[oc])
        d["_id"] = did
        d["email"] = d["email"].upper() if j % 2 == 0 else d["email"].replace("@", "@ ").replace("@ ", "@")
        d["email"] = " " + d["email"] if j % 3 == 0 else d["email"]
        raw_customers.append(d)
        mine = [i for i in pool if orders[i]["customer_id"] == oc][:2]
        for i in mine:
            raw_orders[i]["customer_id"] = did
            pool.remove(i)
            reassigned.append(orders[i]["_id"])
    manifest["duplicate_customers"] = {"count": len(dup_map), "duplicate_id_to_original_id": dup_map,
                                       "orders_pointing_at_duplicate_ids": len(reassigned)}

    def take(k, cond=None):
        out = []
        for i in list(pool):
            if len(out) == k:
                break
            if cond is None or cond(i):
                out.append(i)
                pool.remove(i)
        assert len(out) == k
        return out

    dup_src = take(15)
    orphan = take(9)
    badprod = take(5)
    badqty = take(7)
    typo = take(6, lambda i: orders[i]["order_date"].year == 2026)
    badamt = take(10, lambda i: raw_orders[i]["payment"]["discount_inr"] >= 0)
    qtystr = take(20)
    nomethod = take(10)
    noship = take(14)

    # orders pointing at non-existent customers
    for i in orphan:
        raw_orders[i]["customer_id"] = "C%04d" % rng.randint(400, 899)
    # orders with an item pointing at a non-existent product
    for i in badprod:
        raw_orders[i]["items"][-1]["product_id"] = "P%03d" % rng.randint(90, 120)
    # non-positive quantities
    for k, i in enumerate(badqty):
        raw_orders[i]["items"][0]["qty"] = 0 if k < 3 else -1
    # transposed-digit year typo: 2026 -> 2062 (kept as a flag; the date is formatted later)
    typo_set = set(typo)
    # wrong payment amounts (x10 slip, or off by a small amount)
    for k, i in enumerate(badamt):
        a = raw_orders[i]["payment"]["amount_inr"]
        raw_orders[i]["payment"]["amount_inr"] = a * 10 if k < 5 else a + rng.randint(40, 300)
    # quantities stored as text
    for i in qtystr:
        raw_orders[i]["items"][0]["qty"] = str(raw_orders[i]["items"][0]["qty"])
    # missing payment method / missing ship city (null, blank or key absent)
    for k, i in enumerate(nomethod):
        if k % 2 == 0:
            raw_orders[i]["payment"]["method"] = None
        else:
            del raw_orders[i]["payment"]["method"]
    for k, i in enumerate(noship):
        r = k % 3
        if r == 0:
            raw_orders[i]["ship_city"] = None
        elif r == 1:
            raw_orders[i]["ship_city"] = ""
        else:
            del raw_orders[i]["ship_city"]
    # exact double-submissions: same order saved twice under a new id
    dup_orders = []
    for j, i in enumerate(dup_src):
        d = copy.deepcopy(raw_orders[i])
        d["_id"] = "O%05d" % (1501 + j)
        dup_orders.append(d)
    typo_dates_raw = {}
    manifest["orders"] = {
        "duplicate_orders": {"count": len(dup_orders), "duplicate_id_to_original_id": {d["_id"]: orders[i]["_id"] for d, i in zip(dup_orders, dup_src)}},
        "orphan_customer_ref": sorted(orders[i]["_id"] for i in orphan),
        "orphan_product_ref": sorted(orders[i]["_id"] for i in badprod),
        "non_positive_qty": sorted(orders[i]["_id"] for i in badqty),
        "year_typo_2026_to_2062": sorted(orders[i]["_id"] for i in typo),
        "wrong_amount": sorted(orders[i]["_id"] for i in badamt),
        "qty_stored_as_text": sorted(orders[i]["_id"] for i in qtystr),
        "missing_payment_method": sorted(orders[i]["_id"] for i in nomethod),
        "missing_ship_city": sorted(orders[i]["_id"] for i in noship),
    }
    manifest["orders"]["expected_quarantined"] = sorted(manifest["orders"]["orphan_customer_ref"]
                                                      + manifest["orders"]["orphan_product_ref"]
                                                      + manifest["orders"]["non_positive_qty"])
    manifest["customers_joined_after_first_order"] = sorted(fix_custs)

    # ------------------------------------------------------------------ WRITE RAW CUSTOMERS
    nr = random.Random(SEED + 1)  # separate stream for "noise" (spelling / format variants)
    raw_c_out = []
    no_email = [c["_id"] for c in customers if c["_id"] not in dup_origs]
    nr.shuffle(no_email)
    no_email = set(no_email[:6])
    no_city = list(c["_id"] for c in customers)
    nr.shuffle(no_city)
    no_city = set(no_city[:10])
    for c in raw_customers:
        d = {"_id": c["_id"], "name": c["name"], "email": c["email"], "city": c["city"],
             "joined_on": c["joined_on"], "segment": c["segment"]}
        if c["_id"] in fix_custs:
            d["joined_on"] = c["joined_on"] + dt.timedelta(days=20)
        d["joined_on"] = fmt_date(nr, d["joined_on"])
        if c["_id"] in no_email:
            if nr.random() < 0.5:
                d["email"] = None
            else:
                del d["email"]
        if c["_id"] in no_city:
            r = nr.random()
            if r < 0.34:
                d["city"] = None
            elif r < 0.67:
                d["city"] = ""
            else:
                del d["city"]
        elif nr.random() < 0.15 and d["city"] in CITY_VARIANTS:
            d["city"] = nr.choice(CITY_VARIANTS[d["city"]])
        if nr.random() < 0.12:
            d["segment"] = nr.choice(SEGMENT_VARIANTS[d["segment"]])
        raw_c_out.append(d)

    # ------------------------------------------------------------------ WRITE RAW PRODUCTS
    raw_p = [copy.deepcopy(p) for p in products]
    idxs = list(range(len(raw_p)))
    nr.shuffle(idxs)
    cat_i, price_str_i, neg_i, stock_i, noauth_i = idxs[:14], idxs[14:20], idxs[20:22], idxs[22:26], idxs[26:30]
    for i in cat_i:
        raw_p[i]["category"] = nr.choice(CAT_VARIANTS[raw_p[i]["category"]])
    for k, i in enumerate(price_str_i):
        p = raw_p[i]["price_inr"]
        raw_p[i]["price_inr"] = ("\u20b9%d" % p) if k % 2 == 0 else ("%d.00" % p)
    for i in neg_i:
        raw_p[i]["price_inr"] = -raw_p[i]["price_inr"]
    for i in stock_i:
        raw_p[i]["stock"] = str(raw_p[i]["stock"])
    for k, i in enumerate(noauth_i):
        if k % 2 == 0:
            raw_p[i]["author"] = None
        else:
            del raw_p[i]["author"]
    manifest["products"] = {
        "category_variants": sorted(raw_p[i]["_id"] for i in cat_i),
        "price_stored_as_text": sorted(raw_p[i]["_id"] for i in price_str_i),
        "negative_price": sorted(raw_p[i]["_id"] for i in neg_i),
        "stock_stored_as_text": sorted(raw_p[i]["_id"] for i in stock_i),
        "missing_author": sorted(raw_p[i]["_id"] for i in noauth_i),
    }

    # ------------------------------------------------------------------ WRITE RAW ORDERS
    all_raw_orders = []
    src_idx = list(range(len(raw_orders))) + [None] * len(dup_orders)
    for o, si in zip(raw_orders + dup_orders, src_idx):
        d = copy.deepcopy(o)
        od = d["order_date"]
        if si is not None and si in typo_set:
            od = od.replace(year=2062)  # 2026 typed as 2062
        d["order_date"] = fmt_date(nr, od)
        if nr.random() < 0.08:
            d["status"] = nr.choice(STATUS_VARIANTS[d["status"]])
        m = d["payment"].get("method")
        if m is not None and nr.random() < 0.06:
            d["payment"]["method"] = nr.choice(METHOD_VARIANTS[m])
        sc = d.get("ship_city")
        if sc and nr.random() < 0.06 and sc in CITY_VARIANTS:
            d["ship_city"] = nr.choice(CITY_VARIANTS[sc])
        all_raw_orders.append(d)

    # ------------------------------------------------------------------ RAW-LEVEL COUNTS FOR THE MANIFEST
    manifest["noise_counts_in_raw"] = {
        "customers_city_non_canonical": sum(1 for c in raw_c_out if c.get("city") not in (None, "") and c["city"] not in CITIES),
        "customers_segment_non_canonical": sum(1 for c in raw_c_out if c["segment"] not in ("Regular", "Premium")),
        "customers_email_missing": len(no_email),
        "customers_city_missing": len(no_city),
        "orders_status_non_canonical": sum(1 for o in all_raw_orders if o["status"] not in STATUSES),
        "orders_method_non_canonical": sum(1 for o in all_raw_orders if o["payment"].get("method") not in (None,) + tuple(METHODS)),
        "orders_ship_city_non_canonical": sum(1 for o in all_raw_orders if o.get("ship_city") not in (None, "") and o["ship_city"] not in CITIES),
    }
    manifest["raw_row_counts"] = {"customers": len(raw_c_out), "products": len(raw_p), "orders": len(all_raw_orders)}

    # ------------------------------------------------------------------ SAVE
    def default(o):
        if isinstance(o, (dt.date, dt.datetime)):
            return o.isoformat()
        raise TypeError

    def dump(path, obj):
        with open(path, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1, default=default)

    dump(os.path.join(RAW_DIR, "customers.json"), raw_c_out)
    dump(os.path.join(RAW_DIR, "products.json"), raw_p)
    dump(os.path.join(RAW_DIR, "orders.json"), all_raw_orders)
    dump(os.path.join(RAW_DIR, "injection_manifest.json"), manifest)
    dump(os.path.join(TRUTH_DIR, "customers.json"), customers)
    dump(os.path.join(TRUTH_DIR, "products.json"), products)
    dump(os.path.join(TRUTH_DIR, "orders.json"), orders)

    print("raw rows      :", manifest["raw_row_counts"])
    print("status counts :", dict(Counter(o["status"] for o in orders)))
    print("noise in raw  :", manifest["noise_counts_in_raw"])


if __name__ == "__main__":
    main()
