# Cleaning & validation log

Evidence for the "Clean and validate" requirement. Everything below was produced by running the scripts in `scripts/` against a real MongoDB 7.0 server; the numbers are copied from `outputs/validate_raw.json`, `outputs/validate_clean.json` and `outputs/cleaning_actions.json`, not typed by hand.

**Method.** (1) load the data exactly as received into `raw_*`; (2) run 31 checks on it (`02_validate.js`, `TARGET=raw`); (3) apply documented fixes to *copies* (`03_clean.js`) — the raw collections are never touched; (4) install `$jsonSchema` validators; (5) run the same 31 checks on the clean collections (`TARGET=clean`) and reconcile the counts.

## 1. Record counts reconcile

| Collection | Raw | Removed / moved | Clean | Reconciliation |
|---|---|---|---|---|
| customers | 312 | 12 duplicates merged | 300 | 312 raw - 12 duplicates = 300 |
| products | 60 | 0 | 60 | unchanged |
| orders | 1,515 | 15 duplicates deleted, 21 moved to `orders_quarantine` | 1,479 | 1515 raw - 15 duplicates - 21 quarantined = 1479 |

Nothing disappears silently: duplicates are the only deletions; every untrustworthy order is kept in `orders_quarantine` with its reason.

## 2. Before / after on every check (the data-quality checklist)

| ID | Check (records affected) | Before (raw) | After (clean) | Result |
|---|---|---:|---:|---|
| C-01 | Documents in collection | 312 | 300 | Info (row count) |
| C-02 | Duplicate customer records (extra copies sharing a normalised e-mail) | 12 | 0 | Fixed |
| C-03 | E-mail missing or blank | 6 | 6 | Accepted - legal `null` (no e-mail on file) |
| C-04 | City missing or blank | 10 | 0 | Fixed |
| C-05 | City present but not a canonical spelling | 32 | 0 | Fixed |
| C-06 | Segment not in {Regular, Premium} | 42 | 0 | Fixed |
| C-07 | joined_on not stored as a BSON date | 312 | 0 | Fixed |
| C-08 | joined_on later than the customer's first order | 5 | 0 | Fixed |
| C-09 | City holds the placeholder 'Unknown' (legal, flags a missing city) | 0 | 10 | Placeholder - legal value `Unknown` |
| P-01 | Documents in collection | 60 | 60 | Info (row count) |
| P-02 | Category not a canonical spelling | 14 | 0 | Fixed |
| P-03 | price_inr stored as text | 6 | 0 | Fixed |
| P-04 | price_inr <= 0 or not numeric | 2 | 0 | Fixed |
| P-05 | stock stored as text | 4 | 0 | Fixed |
| P-06 | Author missing (legal: anthologies / unknown) | 4 | 4 | Accepted - legal `null` (no author on file) |
| P-07 | Duplicate products (same title + author) | 0 | 0 | No issue found (check repeated, nothing to fix) |
| O-01 | Documents in collection | 1,515 | 1,479 | Info (row count) |
| O-02 | Duplicate orders (extra copies: same customer, date, items, amount) | 15 | 0 | Fixed |
| O-03 | order_date not stored as a BSON date | 1,515 | 0 | Fixed |
| O-04 | order_date outside 2025-01-01..2026-11-30 (or unparseable) | 6 | 0 | Fixed |
| O-05 | Status not in the allowed list | 123 | 0 | Fixed |
| O-06 | Payment method present but not canonical | 75 | 0 | Fixed |
| O-07 | Payment method missing or blank | 10 | 0 | Fixed |
| O-08 | ship_city missing or blank | 14 | 0 | Fixed |
| O-09 | ship_city present but not canonical | 76 | 0 | Fixed |
| O-10 | Orders with an item quantity stored as text | 20 | 0 | Fixed |
| O-11 | Orders with an item quantity <= 0 | 7 | 0 | Fixed |
| O-12 | customer_id with no matching customer (broken reference) | 9 | 0 | Fixed |
| O-13 | Orders with an item whose product_id has no matching product | 5 | 0 | Fixed |
| O-14 | amount_inr != sum(qty x unit_price) - discount (orders with positive quantities) | 10 | 0 | Fixed |
| O-15 | Payment method holds the placeholder 'Unknown' (legal, flags a missing method) | 0 | 10 | Placeholder - legal value `Unknown` |

*Source & scope, Meaning & types, Uniqueness & relationships, Validity & plausibility, Cleaning trail and Fitness for the question — the six checklist headings from the assignment page — map to: C-02/P-07/O-02/O-12/O-13 (uniqueness & relationships), C-07/P-03/P-05/O-03/O-10 (types), C-05/C-06/O-05/O-06/O-09/P-02 (categories), O-04/O-11/P-04/C-08 (validity), O-14 + query Q23 (reconciled totals), query Q27 (outlier scan).*

## 3. What was done to fix each issue

| Step | Collection | Issue found | Rule applied | Records affected |
|---:|---|---|---|---:|
| 1 | customers | E-mail had stray spaces / upper case | trim + lower-case | 8 |
| 2 | customers | E-mail missing/blank (kept, stored as explicit null) | no value invented; legal per data dictionary | 6 |
| 3 | customers | City spelling variants (Bangalore, Bombay, 'delhi', ...) | map via CITY_ALIASES to canonical city | 32 |
| 4 | customers | City missing/blank | set to 'Unknown' (placeholder allowed by the data dictionary) | 10 |
| 5 | customers | Segment case variants ('premium', 'REGULAR', ...) | map to Regular / Premium | 42 |
| 6 | customers | joined_on stored as text in 3 formats | parse ISO, DD/MM/YYYY, DD-Mon-YYYY -> BSON date (UTC midnight) | 312 |
| 7 | customers | Duplicate customer records (same normalised e-mail, new id) | keep lowest id, delete the copy | 12 |
| 8 | orders | Orders that pointed at a duplicate customer id | re-pointed to the surviving customer id | 24 |
| 9 | products | Category spelling variants / typo ('Fictoin', 'Non Fiction', ...) | map via CATEGORY_ALIASES | 14 |
| 10 | products | price_inr stored as text ('₹499', '499.00') | strip symbol, parse, store as int | 6 |
| 11 | products | Negative price (sign error) | restore from the modal unit_price on that product's order lines; flag dq_flags | 2 |
| 12 | products | stock stored as text | convert to int | 4 |
| 13 | products | Author missing (kept: legal value) | no change except one explicit null | 4 |
| 14 | orders | order_date stored as text in 3 formats | parse -> BSON date (UTC midnight) | 1,515 |
| 15 | orders | order_date year typo 2062 (transposed 2026) | swap last two year digits when result lies in 2025-01-01..2026-11-30; flag dq_flags | 6 |
| 16 | orders | Status case/spelling variants ('delivered', 'canceled', ...) | map via STATUS_ALIASES | 123 |
| 17 | orders | Payment method variants ('upi', 'CC', 'Cash on Delivery', ...) | map via METHOD_ALIASES | 75 |
| 18 | orders | Payment method missing | set to 'Unknown' (legal placeholder) | 10 |
| 19 | orders | ship_city spelling variants | map via CITY_ALIASES | 76 |
| 20 | orders | Item quantity stored as text | convert to int | 20 |
| 21 | orders | Duplicate orders (same customer, date, items, amount) | keep lowest _id, delete the copy | 15 |
| 22 | orders | customer_id matches no customer (broken reference) | moved to orders_quarantine, not deleted | 9 |
| 23 | orders | Item product_id matches no product (broken reference) | moved to orders_quarantine, not deleted | 5 |
| 24 | orders | Item quantity <= 0 | moved to orders_quarantine, not deleted | 7 |
| 25 | orders | payment.amount_inr != sum(qty x unit_price) - discount | recompute from the line items (authoritative); flag dq_flags | 10 |
| 26 | orders | ship_city missing | impute customer's city (assumption: ship to home city); flag dq_flags | 14 |
| 27 | customers | joined_on later than the customer's first order | set joined_on = date of first order; flag dq_flags | 5 |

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
customers (all fields)               285/300   exact    15 expected-diff     0 unexpected [blank in raw: 6 e-mails, 10 cities]
products (all fields)                 56/60    exact     4 expected-diff     0 unexpected [author blank in raw: 4]
order ids conserved                clean 1479 + quarantine 21 = 1500 = truth 1500
orders kept (all fields)            1468/1479  exact    11 expected-diff     0 unexpected [method 'Unknown' 10; ship_city imputed wrongly 1, correctly 13]
quarantine == injected bad refs/qty MATCH (21 orders)

RESULT: PASS - cleaning recovered every recoverable value
```

*Real data has no answer key; this proves the rules do what they claim on a dataset where the right answer is known.*

## 6. Reproduce
```
cd scripts && TARGET=raw   mongosh "$MONGODB_URI" --quiet --file 02_validate.js
cd scripts && mongosh "$MONGODB_URI" --quiet --file 03_clean.js
cd scripts && TARGET=clean mongosh "$MONGODB_URI" --quiet --file 02_validate.js
```
(or simply `./scripts/run_all.sh`).
