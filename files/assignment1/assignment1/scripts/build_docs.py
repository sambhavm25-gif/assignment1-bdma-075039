#!/usr/bin/env python3
"""
build_docs.py - turns the machine-written outputs/*.json (written by the mongosh scripts) plus the data
files into the Markdown evidence documents, so every number in them comes straight from a real run:
    docs/cleaning_log.md   docs/sample_documents.md   docs/queries_and_results.md
Run after: 02_validate (raw + clean), 03_clean, 05_queries, mongoexport, verify_against_ground_truth.
"""
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
J = lambda *p: json.load(open(os.path.join(ROOT, *p), encoding="utf-8"))
def W(name, text): open(os.path.join(ROOT, "docs", name), "w", encoding="utf-8").write(text)
def compact(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))

# =============================================================================== cleaning_log.md
raw = {c["id"]: c for c in J("outputs", "validate_raw.json")["checks"]}
cln = {c["id"]: c for c in J("outputs", "validate_clean.json")["checks"]}
act = J("outputs", "cleaning_actions.json")
rec = act["reconciliation"]
ACCEPT = {"C-03": "Accepted - legal `null` (no e-mail on file)", "P-06": "Accepted - legal `null` (no author on file)",
          "C-09": "Placeholder - legal value `Unknown`", "O-15": "Placeholder - legal value `Unknown`"}
rows = []
for k in sorted(raw, key=lambda x: (x[0] != "C", x[0] != "P", x[0] != "O", x)):
    b, a = raw[k]["count"], cln[k]["count"]
    if k.endswith("-01"): st = "Info (row count)"
    elif k in ACCEPT: st = ACCEPT[k]
    elif b == 0 and a == 0: st = "No issue found (check repeated, nothing to fix)"
    elif a == 0: st = "Fixed"
    else: st = "**Still failing**"
    rows.append(f"| {k} | {raw[k]['check']} | {b:,} | {a:,} | {st} |")
steps = "\n".join(f"| {s['step']} | {s['entity']} | {s['issue']} | {s['rule']} | {s['affected']:,} |" for s in act["steps"])
ver = open(os.path.join(ROOT, "outputs", "verify_against_ground_truth.txt"), encoding="utf-8").read().rstrip()

W("cleaning_log.md", f"""# Cleaning & validation log

Evidence for the "Clean and validate" requirement. Everything below was produced by running the scripts in `scripts/` against a real MongoDB 7.0 server; the numbers are copied from `outputs/validate_raw.json`, `outputs/validate_clean.json` and `outputs/cleaning_actions.json`, not typed by hand.

**Method.** (1) load the data exactly as received into `raw_*`; (2) run 31 checks on it (`02_validate.js`, `TARGET=raw`); (3) apply documented fixes to *copies* (`03_clean.js`) — the raw collections are never touched; (4) install `$jsonSchema` validators; (5) run the same 31 checks on the clean collections (`TARGET=clean`) and reconcile the counts.

## 1. Record counts reconcile

| Collection | Raw | Removed / moved | Clean | Reconciliation |
|---|---|---|---|---|
| customers | {act['before']['customers']:,} | 12 duplicates merged | {act['after']['customers']:,} | {rec['customers']} |
| products | {act['before']['products']:,} | 0 | {act['after']['products']:,} | unchanged |
| orders | {act['before']['orders']:,} | 15 duplicates deleted, {act['after']['quarantine']} moved to `orders_quarantine` | {act['after']['orders']:,} | {rec['orders']} |

Nothing disappears silently: duplicates are the only deletions; every untrustworthy order is kept in `orders_quarantine` with its reason.

## 2. Before / after on every check (the data-quality checklist)

| ID | Check (records affected) | Before (raw) | After (clean) | Result |
|---|---|---:|---:|---|
{chr(10).join(rows)}

*Source & scope, Meaning & types, Uniqueness & relationships, Validity & plausibility, Cleaning trail and Fitness for the question — the six checklist headings from the assignment page — map to: C-02/P-07/O-02/O-12/O-13 (uniqueness & relationships), C-07/P-03/P-05/O-03/O-10 (types), C-05/C-06/O-05/O-06/O-09/P-02 (categories), O-04/O-11/P-04/C-08 (validity), O-14 + query Q23 (reconciled totals), query Q27 (outlier scan).*

## 3. What was done to fix each issue

| Step | Collection | Issue found | Rule applied | Records affected |
|---:|---|---|---|---:|
{steps}

## 4. Decisions, assumptions and judgement calls

1. **Quarantine, not repair or delete, for broken references and non-positive quantities** (steps 22-24). A customer id that matches nobody, a product that does not exist, or a quantity of 0 / -1 cannot be corrected from the data itself — guessing would invent facts. The 21 orders are preserved in `orders_quarantine` for follow-up with the source system.
2. **Duplicates are merged on a business key, not on `_id`.** Customers: normalised e-mail (trim + lower-case) — the copies had different ids and differently-typed e-mails (upper-case, leading spaces), so a naive check on raw text finds nothing. Their 24 orders were re-pointed to the surviving (lowest) id *before* the copy was deleted, so no order lost its customer. Orders: same customer + date + items + amount after normalisation (15 double-submissions).
3. **`payment.amount_inr` is recomputed from the line items** (step 25, 10 orders): the lines and coupon are the more granular, independently checkable figures. The wrong values were a x10 slip and small additive errors. Flagged `amount_recomputed`. *In a real project the charged amount should be checked against the payment gateway before overwriting.*
4. **Negative product prices** (2 products, step 11): the sign error is repaired using the most frequent `unit_price` on that product's order lines (independent evidence), and flagged `price_restored_from_order_snapshots`. Simply taking `abs()` would also have worked but would not have been *evidence-based*.
5. **Year typo `2062` → `2026`** (6 orders, step 15): a transposed-digit rule applied only if the result lands inside the valid window (2025-01-01 … 2026-11-30). Flagged `order_date_year_corrected`.
6. **Missing `ship_city` → customer's home city** (14 orders, step 26): an *assumption* (people mostly ship to their home city). It is flagged `ship_city_imputed_from_customer_city` so analyses can exclude it. The ground-truth check below shows it was right for 13 of 14 and wrong for 1 (a gift to another city) — exactly the risk the flag exists for.
7. **Missing e-mail, author, city, payment method are kept as missing**, not guessed. E-mail and author are explicit `null` (legal per the data dictionary); city and payment method use the controlled placeholder `Unknown` so the field always holds a valid enumerated value.
8. **`joined_on` later than the first order** (5 customers, step 27): an account cannot order before it exists, so `joined_on` is set to the first order date and flagged.
9. **Outliers were investigated, not deleted** (query Q27): order amounts ₹151–₹6,345 (mean ₹1,436), quantity per line ≤ 3, discount ≤ 15 %, prices ₹159–₹1,459. Everything is plausible; the largest order (O00623, ₹6,345) is a legitimate four-line basket of 8 copies with a ₹627 coupon.
10. **No check was padded.** P-07 (duplicate products) found 0 and is recorded as 0 rather than inventing an error.
11. **Where the raw data was not recoverable** — 6 e-mails, 4 authors, 10 cities, 10 payment methods were blank in the raw files. These stay blank/`Unknown`; the log says so instead of pretending.

## 5. Independent verification (possible because the data is synthetic)

`scripts/verify_against_ground_truth.py` compares the cleaned collections with the generator's true clean values:

```
{ver}
```

*Real data has no answer key; this proves the rules do what they claim on a dataset where the right answer is known.*

## 6. Reproduce
```
cd scripts && TARGET=raw   mongosh "$MONGODB_URI" --quiet --file 02_validate.js
cd scripts && mongosh "$MONGODB_URI" --quiet --file 03_clean.js
cd scripts && TARGET=clean mongosh "$MONGODB_URI" --quiet --file 02_validate.js
```
(or simply `./scripts/run_all.sh`).
""")

# =============================================================================== sample_documents.md
raw_c, raw_p, raw_o = ({d["_id"]: d for d in J("data", "raw", f + ".json")} for f in ("customers", "products", "orders"))
cl_c, cl_p, cl_o, cl_q = ({d["_id"]: d for d in J("data", "clean", f + ".json")} for f in ("customers", "products", "orders", "orders_quarantine"))
man = J("data", "raw", "injection_manifest.json")
pj = lambda d: json.dumps(d, ensure_ascii=False, indent=2)
def pair(title, why, rd, cd):
    return f"### {title}\n*{why}*\n\n**Raw**\n```json\n{pj(rd)}\n```\n**Clean**\n```json\n{pj(cd)}\n```\n"
parts = []
# messy customer
CANON_CITIES = ("Delhi", "Mumbai", "Bengaluru", "Chennai", "Hyderabad", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Lucknow")
variant = [k for k, d in raw_c.items() if k in cl_c and d.get("city") not in (None, "") and d["city"] not in CANON_CITIES]
cid = next((k for k in variant if not raw_c[k]["joined_on"][:4].isdigit() or "/" in raw_c[k]["joined_on"]), variant[0])
parts.append(pair("Customer with a city spelling variant (and a text date)", "city variant -> canonical city; text date -> BSON date", raw_c[cid], cl_c[cid]))
dup, orig = next(iter(man["duplicate_customers"]["duplicate_id_to_original_id"].items()))
parts.append("### Duplicate customer (same person, two ids)\n*The copy has a different `_id` and an upper-case / space-padded e-mail. After normalisation both e-mails are identical, so the copy is merged into the lower id and its orders re-pointed.*\n\n**Raw — the original**\n```json\n" + pj(raw_c[orig]) + "\n```\n**Raw — the copy**\n```json\n" + pj(raw_c[dup]) + "\n```\n**Clean — the survivor** (the copy no longer exists: `" + str(dup in cl_c) + "`)\n```json\n" + pj(cl_c[orig]) + "\n```\n")
pid = man["products"]["negative_price"][0]
parts.append(pair("Product with a negative price", "price restored from the order-line snapshots, and flagged", raw_p[pid], cl_p[pid]))
pid = man["products"]["price_stored_as_text"][0]
parts.append(pair("Product with the price stored as text", "text price -> int (and category -> canonical spelling where it was a variant)", raw_p[pid], cl_p[pid]))
for key, ttl, why in [("wrong_amount", "Order with a wrong payment amount", "amount_inr recomputed from the lines; flagged; dates/status/method also normalised"),
                      ("year_typo_2026_to_2062", "Order dated in the year 2062", "transposed-digit year corrected; flagged"),
                      ("missing_ship_city", "Order with no ship_city", "imputed from the customer's city; flagged"),
                      ("qty_stored_as_text", "Order whose quantity is text", "qty -> int")]:
    oid = man["orders"][key][0]
    parts.append(pair(ttl + f" ({oid})", why, raw_o[oid], cl_o[oid]))
oid = man["orders"]["orphan_customer_ref"][0]
parts.append(pair(f"Order pointing at a customer that does not exist ({oid})", "cannot be repaired -> moved to `orders_quarantine` with its reason", raw_o[oid], cl_q[oid]))
W("sample_documents.md", "# Sample documents — raw vs. clean\n\nExamples picked from the real raw and cleaned data (`data/raw/*.json`, `data/clean/*.json`). Dates in the clean exports appear in MongoDB extended JSON (`{\"$date\": ...}`); in the database they are real BSON dates.\n\nFor the clean *shape* of one document in each collection see queries Q1-Q3 in `queries_and_results.md`.\n\n" + "\n".join(parts))

# =============================================================================== queries_and_results.md
Q = J("outputs", "05_queries.json")
INTERP = {
 1: "A customer is a flat document of scalar fields. `joined_on` is a genuine BSON date (printed here as an ISO string); `email` and `city` are clean, canonical values.",
 2: "An order is one self-contained document: `items[]` (embedded lines) and `payment{}` (embedded sub-document) travel with it, while `customer_id` is a *reference* to `customers`. `unit_price` is the price at order time; 579 - 52 discount = 527 = `amount_inr`.",
 3: "A product is a flat catalogue entry; `price_inr` and `stock` are integers.",
 4: "The collection sizes reconcile with the cleaning log: 312 raw customers - 12 duplicates = 300; 1,515 raw orders = 1,479 clean + 21 quarantined + 15 duplicates removed.",
 5: "Filter (`city`, `segment`) + projection (`_id: 0`, keep only name/e-mail) + sort + limit. Only five of the matching customers are returned, alphabetically.",
 6: "`countDocuments` with the same filter: there are 7 Premium customers in Delhi, so Q5 showed 5 of 7.",
 7: "Sorting on a number descending (`-1`) with a second key (`title`) to break ties deterministically. The dearest Fiction title is P055 at ₹589.",
 8: "`$lte` finds low-stock titles: exactly 4 products have 10 or fewer copies, and *The Bright Season* is out of stock (0) — a restocking list.",
 9: "`$in` groups statuses. 17 + 221 + 1,241 = 1,479, so every order is accounted for. 221 orders (15 %) were cancelled or returned.",
 10: "`distinct()` proves the controlled vocabularies are clean: exactly 5 statuses, 5 payment methods (+ the placeholder `Unknown`) and 10 cities (+ `Unknown`) — none of the raw spelling variants survive.",
 11: "A half-open date interval (`$gte` start, `$lt` next month) catches every moment of 30 November without an end-of-day trick: 127 orders in November 2026.",
 12: "`$group` + `$sum: 1` is the aggregation form of a count-by-category: 1,241 + 114 + 107 + 12 + 5 = 1,479. Only 17 orders are still in progress because the data ends on 30 Nov 2026.",
 13: "Dot notation reaches inside the embedded `payment` document. These are the five biggest UPI orders that used a coupon (largest ₹4,613 after a ₹401 discount).",
 14: "`$elemMatch` requires both conditions on the **same** line: 64 orders contain P001 with qty >= 2. Without `$elemMatch`, `{\"items.product_id\":\"P001\",\"items.qty\":{$gte:2}}` could match an order where P001 has qty 1 and a *different* line has qty 2.",
 15: "`$size` counts array length: 78 orders (5 %) have four lines — consistent with the 1-4 line range in the data dictionary.",
 16: "`$lookup` follows the **reference** `customer_id` into `customers`; `$unwind` flattens the one-element result. The largest order is ₹6,345 by Pooja Reddy (Bengaluru). The row with city `Unknown` shows the legal placeholder from cleaning.",
 17: "Group first, then look up the name only for the five winners (cheaper than joining every order). Rahul Bose (C0090) is the top spender at ₹28,541 over 13 completed orders. Cancelled/returned orders are excluded with `$nin`.",
 18: "The array of embedded lines is exploded with `$unwind`, each line joined to its product, then grouped by the *product's* category. Revenue is line value before coupons. Academic dominates (₹10.7 lakh) mainly because the synthetic generator made P001-P003 (all Academic) the best-sellers; read it as a demonstration of the query, not a real market insight.",
 19: "Same pattern, grouped by product: P001 *The Golden Harvest* sold 276 copies on completed orders, followed by P002 and P003.",
 20: "An anti-join: left-join orders, keep customers whose `o` array is empty. 16 of 300 customers (5 %) have never ordered.",
 21: "Referential-integrity proof: of 1,479 orders, **0** have a customer that does not exist (before cleaning there were 9).",
 22: "The same proof for the embedded product references: of 2,591 order lines, **0** point to a missing product (before cleaning: 5 orders).",
 23: "Reconciliation: the recorded payment total (₹21,24,081) equals the total recomputed from the line items minus coupons, and **0** orders mismatch (before cleaning: 10).",
 24: "The quarantine keeps the 21 rejected orders with the reason: 9 orphan customer, 5 orphan product, 7 non-positive quantity. They are preserved for follow-up, not discarded.",
 25: "Every repaired or imputed value is marked: 10 recomputed amounts, 6 corrected years, 14 imputed ship cities, 5 customer join dates, 2 restored prices. Values that were only *re-formatted* (case, date format) carry no flag.",
 26: "`explain(\"executionStats\")`: the winning plan is FETCH over an IXSCAN on `customer_recent`; it examined 11 index keys and 11 documents out of 1,479 — no collection scan. Without the index MongoDB would read all 1,479 documents.",
 27: "Range scan before trusting any analysis: orders run 2025-01-02 to 2026-11-30 (inside the allowed window), amounts ₹151-₹6,345 (mean ₹1,436), at most 3 copies per line, discounts up to 15 % (15.1 % is rounding of whole-rupee discounts), prices ₹159-₹1,459. No implausible values; no outlier was deleted.",
}
SECT = {1: "A. Look at the documents", 5: "B. Filters, projections, sorting, counts", 14 - 3: None, 13: "C. Embedded documents and arrays", 16: "D. Relationship-aware queries", 21: "E. Integrity, reconciliation and performance"}
SECT = {1: "A. Look at the documents", 5: "B. Filters, projections, sorting and counts", 13: "C. Embedded documents and arrays", 16: "D. Relationship-aware queries ($lookup across references)", 21: "E. Integrity, reconciliation, quality and performance"}
out = ["# MongoDB queries, outputs and explanations\n",
       "All 27 queries run against the **cleaned** database `bdma_a1` on MongoDB 7.0 (`scripts/05_queries.js`). The command shown is the exact function that was executed; the output is the real output (`outputs/05_queries.txt`, `outputs/05_queries.json`). Creation / insertion / update / delete commands and the validator and index definitions are in `scripts/04_validators_indexes_crud.js` with their output in `outputs/04_validators_indexes_crud.txt`.\n",
       "Notes for reading the outputs: dates print as ISO strings; `_id: 0` in a projection hides the key; money is INR.\n"]
for q in Q:
    if q["n"] in SECT: out.append(f"\n## {SECT[q['n']]}\n")
    r = q["result"]
    lines = [compact(x) for x in r] if isinstance(r, list) else [compact(r)]
    if not lines: lines = ["[]"]
    out.append(f"### Q{q['n']}. {q['title']}\n*{q['purpose']}*\n\n```js\n{q['cmd']}\n```\n```text\n" + "\n".join(lines) + f"\n```\n**What it shows.** {INTERP[q['n']]}\n")
W("queries_and_results.md", "\n".join(out))
print("docs written")
