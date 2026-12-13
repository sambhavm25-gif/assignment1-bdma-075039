# Cleaning & validation log

Evidence for the "Clean and validate" requirement. Everything below was produced by running `clean_data.js` against a real MongoDB 7.0 server; the numbers are copied from its console output (reproduced in full in the appendix at the end), not typed by hand.

**Method.** (1) load the data exactly as received into `raw_*`; (2) run 31 checks on it (Part 2 of `clean_data.js`); (3) apply documented fixes to *copies* (Part 3) — the raw collections are never touched; (4) run the same 31 checks on the clean collections and reconcile the counts (Part 4); (5) install `$jsonSchema` validators and indexes (Part 5).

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
6. **Missing `ship_city` → customer's home city** (14 orders, step 26): an *assumption* (people mostly ship to their home city). It is flagged `ship_city_imputed_from_customer_city` so analyses can exclude it. Because the data is synthetic I could compare with the original values: it was right for 13 of 14 and wrong for 1 (a gift sent to another city) — exactly the risk the flag exists for.
7. **Missing e-mail, author, city, payment method are kept as missing**, not guessed. E-mail and author are explicit `null` (legal per the data dictionary); city and payment method use the controlled placeholder `Unknown` so the field always holds a valid enumerated value.
8. **`joined_on` later than the first order** (5 customers, step 27): an account cannot order before it exists, so `joined_on` is set to the first order date and flagged.
9. **Outliers were investigated, not deleted** (query Q27): order amounts ₹151–₹6,345 (mean ₹1,436), quantity per line ≤ 3, discount ≤ 15 %, prices ₹159–₹1,459. Everything is plausible; the largest order (O00623, ₹6,345) is a legitimate four-line basket of 8 copies with a ₹627 coupon.
10. **No check was padded.** P-07 (duplicate products) found 0 and is recorded as 0 rather than inventing an error.
11. **Where the raw data was not recoverable** — 6 e-mails, 4 authors, 10 cities, 10 payment methods were blank in the raw files. These stay blank/`Unknown`; the log says so instead of pretending.

# Cleaning & validation log

Evidence for the "Clean and validate" requirement. Everything below was produced by running `clean_data.js` against a real MongoDB 7.0 server; the numbers are copied from its console output (reproduced in full in the appendix at the end), not typed by hand.

**Method.** (1) load the data exactly as received into `raw_*`; (2) run 31 checks on it (Part 2 of `clean_data.js`); (3) apply documented fixes to *copies* (Part 3) — the raw collections are never touched; (4) run the same 31 checks on the clean collections and reconcile the counts (Part 4); (5) install `$jsonSchema` validators and indexes (Part 5).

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
6. **Missing `ship_city` → customer's home city** (14 orders, step 26): an *assumption* (people mostly ship to their home city). It is flagged `ship_city_imputed_from_customer_city` so analyses can exclude it. Because the data is synthetic I could compare with the original values: it was right for 13 of 14 and wrong for 1 (a gift sent to another city) — exactly the risk the flag exists for.
7. **Missing e-mail, author, city, payment method are kept as missing**, not guessed. E-mail and author are explicit `null` (legal per the data dictionary); city and payment method use the controlled placeholder `Unknown` so the field always holds a valid enumerated value.
8. **`joined_on` later than the first order** (5 customers, step 27): an account cannot order before it exists, so `joined_on` is set to the first order date and flagged.
9. **Outliers were investigated, not deleted** (query Q27): order amounts ₹151–₹6,345 (mean ₹1,436), quantity per line ≤ 3, discount ≤ 15 %, prices ₹159–₹1,459. Everything is plausible; the largest order (O00623, ₹6,345) is a legitimate four-line basket of 8 copies with a ₹627 coupon.
10. **No check was padded.** P-07 (duplicate products) found 0 and is recorded as 0 rather than inventing an error.
11. **Where the raw data was not recoverable** — 6 e-mails, 4 authors, 10 cities, 10 payment methods were blank in the raw files. These stay blank/`Unknown`; the log says so instead of pretending.

## 5. Before / after examples

Clean documents are shown as exported by `mongoexport`, so dates appear as `{"$date": ...}`; in the database they are real BSON dates.

### Customer with a city spelling variant (and a text date)
*city variant -> canonical city; text date -> BSON date*

**Raw**
```json
{
  "_id": "C0008",
  "name": "Diya Singh",
  "email": "diya.singh15@example.com",
  "city": "BENGALURU",
  "joined_on": "27/11/2023",
  "segment": "Regular"
}
```
**Clean**
```json
{
  "_id": "C0008",
  "name": "Diya Singh",
  "email": "diya.singh15@example.com",
  "city": "Bengaluru",
  "joined_on": {
    "$date": "2023-11-27T00:00:00Z"
  },
  "segment": "Regular"
}
```

### Duplicate customer (same person, two ids)
*The copy has a different `_id` and an upper-case / space-padded e-mail. After normalisation both e-mails are identical, so the copy is merged into the lower id and its orders re-pointed.*

**Raw — the original**
```json
{
  "_id": "C0075",
  "name": "Neha Sharma",
  "email": "neha.sharma69@example.com",
  "city": "Pune",
  "joined_on": "02/02/2025",
  "segment": "PREMIUM"
}
```
**Raw — the copy**
```json
{
  "_id": "C0301",
  "name": "Neha Sharma",
  "email": " NEHA.SHARMA69@EXAMPLE.COM",
  "city": "Pune",
  "joined_on": "2025-02-02",
  "segment": "Premium"
}
```
**Clean — the survivor** (the copy no longer exists: `False`)
```json
{
  "_id": "C0075",
  "name": "Neha Sharma",
  "email": "neha.sharma69@example.com",
  "city": "Pune",
  "joined_on": {
    "$date": "2025-02-02T00:00:00Z"
  },
  "segment": "Premium"
}
```

### Order with a wrong payment amount (O00101)
*amount_inr recomputed from the lines; flagged; dates/status/method also normalised*

**Raw**
```json
{
  "_id": "O00101",
  "customer_id": "C0023",
  "order_date": "2025-07-03",
  "status": "Delivered",
  "ship_city": "Bengaluru",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "Debit Card",
    "discount_inr": 0,
    "amount_inr": 5590
  }
}
```
**Clean**
```json
{
  "_id": "O00101",
  "customer_id": "C0023",
  "order_date": {
    "$date": "2025-07-03T00:00:00Z"
  },
  "status": "Delivered",
  "ship_city": "Bengaluru",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "Debit Card",
    "discount_inr": 0,
    "amount_inr": 559
  },
  "dq_flags": [
    "amount_recomputed"
  ]
}
```

## 6. Reproduce
```bash
./load_data.sh                                       # raw JSON -> raw_* collections
mongosh "$MONGODB_URI" --quiet --file clean_data.js   # check, clean, re-check, validators, indexes
```

## Appendix — console output of `clean_data.js` (real run)

```text
Data-quality checks on the RAW collections (raw_customers, raw_products, raw_orders)
C-01    312  Documents in collection
C-02     12  Duplicate customer records (extra copies sharing a normalised e-mail)
C-03      6  E-mail missing or blank
C-04     10  City missing or blank
C-05     32  City present but not a canonical spelling
C-06     42  Segment not in {Regular, Premium}
C-07    312  joined_on not stored as a BSON date
C-08      5  joined_on later than the customer's first order
C-09      0  City holds the placeholder 'Unknown' (legal, flags a missing city)
O-01   1515  Documents in collection
O-02     15  Duplicate orders (extra copies: same customer, date, items, amount)
O-03   1515  order_date not stored as a BSON date
O-04      6  order_date outside 2025-01-01..2026-11-30 (or unparseable)
O-05    123  Status not in the allowed list
O-06     75  Payment method present but not canonical
O-07     10  Payment method missing or blank
O-08     14  ship_city missing or blank
O-09     76  ship_city present but not canonical
O-10     20  Orders with an item quantity stored as text
O-11      7  Orders with an item quantity <= 0
O-12      9  customer_id with no matching customer (broken reference)
O-13      5  Orders with an item whose product_id has no matching product
O-14     10  amount_inr != sum(qty x unit_price) - discount (orders with positive quantities)
O-15      0  Payment method holds the placeholder 'Unknown' (legal, flags a missing method)
P-01     60  Documents in collection
P-02     14  Category not a canonical spelling
P-03      6  price_inr stored as text
P-04      2  price_inr <= 0 or not numeric
P-05      4  stock stored as text
P-06      4  Author missing (legal: anthologies / unknown)
P-07      0  Duplicate products (same title + author)
Raw counts -> customers 312, products 60, orders 1515

 1 | customers |     8 | E-mail had stray spaces / upper case
 2 | customers |     6 | E-mail missing/blank (kept, stored as explicit null)
 3 | customers |    32 | City spelling variants (Bangalore, Bombay, 'delhi', ...)
 4 | customers |    10 | City missing/blank
 5 | customers |    42 | Segment case variants ('premium', 'REGULAR', ...)
 6 | customers |   312 | joined_on stored as text in 3 formats
 7 | customers |    12 | Duplicate customer records (same normalised e-mail, new id)
 8 | orders    |    24 | Orders that pointed at a duplicate customer id
 9 | products  |    14 | Category spelling variants / typo ('Fictoin', 'Non Fiction', ...)
10 | products  |     6 | price_inr stored as text ('₹499', '499.00')
11 | products  |     2 | Negative price (sign error)
12 | products  |     4 | stock stored as text
13 | products  |     4 | Author missing (kept: legal value)
14 | orders    |  1515 | order_date stored as text in 3 formats
15 | orders    |     6 | order_date year typo 2062 (transposed 2026)
16 | orders    |   123 | Status case/spelling variants ('delivered', 'canceled', ...)
17 | orders    |    75 | Payment method variants ('upi', 'CC', 'Cash on Delivery', ...)
18 | orders    |    10 | Payment method missing
19 | orders    |    76 | ship_city spelling variants
20 | orders    |    20 | Item quantity stored as text
21 | orders    |    15 | Duplicate orders (same customer, date, items, amount)
22 | orders    |     9 | customer_id matches no customer (broken reference)
23 | orders    |     5 | Item product_id matches no product (broken reference)
24 | orders    |     7 | Item quantity <= 0
25 | orders    |    10 | payment.amount_inr != sum(qty x unit_price) - discount
26 | orders    |    14 | ship_city missing
27 | customers |     5 | joined_on later than the customer's first order

Reconciliation:
{
  customers: '312 raw - 12 duplicates = 300',
  orders: '1515 raw - 15 duplicates - 21 quarantined = 1479',
  orders_balance_ok: true,
  customers_balance_ok: true
}

=== BEFORE vs AFTER ===
Data-quality checks on the CLEAN collections (customers, products, orders)
C-01    300  Documents in collection
C-02      0  Duplicate customer records (extra copies sharing a normalised e-mail)
C-03      6  E-mail missing or blank
C-04      0  City missing or blank
C-05      0  City present but not a canonical spelling
C-06      0  Segment not in {Regular, Premium}
C-07      0  joined_on not stored as a BSON date
C-08      0  joined_on later than the customer's first order
C-09     10  City holds the placeholder 'Unknown' (legal, flags a missing city)
O-01   1479  Documents in collection
O-02      0  Duplicate orders (extra copies: same customer, date, items, amount)
O-03      0  order_date not stored as a BSON date
O-04      0  order_date outside 2025-01-01..2026-11-30 (or unparseable)
O-05      0  Status not in the allowed list
O-06      0  Payment method present but not canonical
O-07      0  Payment method missing or blank
O-08      0  ship_city missing or blank
O-09      0  ship_city present but not canonical
O-10      0  Orders with an item quantity stored as text
O-11      0  Orders with an item quantity <= 0
O-12      0  customer_id with no matching customer (broken reference)
O-13      0  Orders with an item whose product_id has no matching product
O-14      0  amount_inr != sum(qty x unit_price) - discount (orders with positive quantities)
O-15     10  Payment method holds the placeholder 'Unknown' (legal, flags a missing method)
P-01     60  Documents in collection
P-02      0  Category not a canonical spelling
P-03      0  price_inr stored as text
P-04      0  price_inr <= 0 or not numeric
P-05      0  stock stored as text
P-06      4  Author missing (legal: anthologies / unknown)
P-07      0  Duplicate products (same title + author)
C-01    312  ->   300   Documents in collection
C-02     12  ->     0   Duplicate customer records (extra copies sharing a normalised e-mail)
C-03      6  ->     6   E-mail missing or blank
C-04     10  ->     0   City missing or blank
C-05     32  ->     0   City present but not a canonical spelling
C-06     42  ->     0   Segment not in {Regular, Premium}
C-07    312  ->     0   joined_on not stored as a BSON date
C-08      5  ->     0   joined_on later than the customer's first order
C-09      0  ->    10   City holds the placeholder 'Unknown' (legal, flags a missing city)
O-01   1515  ->  1479   Documents in collection
O-02     15  ->     0   Duplicate orders (extra copies: same customer, date, items, amount)
O-03   1515  ->     0   order_date not stored as a BSON date
O-04      6  ->     0   order_date outside 2025-01-01..2026-11-30 (or unparseable)
O-05    123  ->     0   Status not in the allowed list
O-06     75  ->     0   Payment method present but not canonical
O-07     10  ->     0   Payment method missing or blank
O-08     14  ->     0   ship_city missing or blank
O-09     76  ->     0   ship_city present but not canonical
O-10     20  ->     0   Orders with an item quantity stored as text
O-11      7  ->     0   Orders with an item quantity <= 0
O-12      9  ->     0   customer_id with no matching customer (broken reference)
O-13      5  ->     0   Orders with an item whose product_id has no matching product
O-14     10  ->     0   amount_inr != sum(qty x unit_price) - discount (orders with positive quantities)
O-15      0  ->    10   Payment method holds the placeholder 'Unknown' (legal, flags a missing method)
P-01     60  ->    60   Documents in collection
P-02     14  ->     0   Category not a canonical spelling
P-03      6  ->     0   price_inr stored as text
P-04      2  ->     0   price_inr <= 0 or not numeric
P-05      4  ->     0   stock stored as text
P-06      4  ->     4   Author missing (legal: anthologies / unknown)
P-07      0  ->     0   Duplicate products (same title + author)
Validators installed. Existing documents re-checked below (a conforming dataset returns 0 failures):
  customers  documents failing the validator: 0
  products   documents failing the validator: 0
  orders     documents failing the validator: 0

Indexes:
  customers _id_              {"_id":1}
  customers uniq_email        {"email":1}
  products  _id_              {"_id":1}
  products  by_category       {"category":1}
  orders    _id_              {"_id":1}
  orders    customer_recent   {"customer_id":1,"order_date":-1}
  orders    by_date           {"order_date":1}
  orders    by_product        {"items.product_id":1}
```
