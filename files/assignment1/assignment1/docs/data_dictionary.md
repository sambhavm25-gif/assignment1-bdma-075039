# Data dictionary (cleaned collections)

Database `bdma_a1`. All data is **synthetic** (see `../README.md`, section 1). Money is in Indian rupees (INR), whole rupees, stored as 32-bit integers. Dates are BSON dates at 00:00 UTC (date-level precision only; no time of day is recorded).
Every rule below is enforced by a `$jsonSchema` validator (`scripts/04_validators_indexes_crud.js`), so a document that breaks it cannot be inserted.

## `customers` (one document = one customer account) — 300 documents

| Field | BSON type | Meaning | Format / units | Allowed values | Missing allowed? |
|---|---|---|---|---|---|
| `_id` | string | Customer identifier (primary key) | `C` + 4 digits, e.g. `C0001` | unique | No |
| `name` | string | Customer's full name (synthetic) | free text, trimmed | non-empty | No |
| `email` | string \| null | Contact e-mail, the business key used to detect duplicates | lower-case, trimmed, `x@y` | unique among non-null values (partial unique index `uniq_email`) | **Yes** — 6 legacy accounts have no e-mail; stored as explicit `null` |
| `city` | string | Customer's home city | canonical spelling | Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow, **Unknown** | `Unknown` is the legal placeholder (10 accounts) |
| `joined_on` | date | Day the account was created | UTC midnight | 2023-01-01 … 2026-11-30; never later than the customer's first order | No |
| `segment` | string | Loyalty tier | — | Regular, Premium | No |
| `dq_flags` | array of string | *Optional.* Lists any value that was repaired rather than just re-formatted | e.g. `joined_on_set_to_first_order_date` | — | Absent on untouched documents |

## `products` (one document = one book title in the catalogue) — 60 documents

| Field | BSON type | Meaning | Format / units | Allowed values | Missing allowed? |
|---|---|---|---|---|---|
| `_id` | string | Product identifier (primary key) | `P` + 3 digits, e.g. `P001` | unique | No |
| `title` | string | Book title (synthetic) | free text | non-empty | No |
| `author` | string \| null | Author (synthetic) | free text | — | **Yes** — 4 titles have no author on file; explicit `null` |
| `category` | string | Catalogue category | canonical spelling | Fiction, Non-Fiction, Academic, Children, Self-Help | No |
| `price_inr` | int | Current list price | INR, whole rupees | ≥ 1 | No |
| `stock` | int | Copies in stock on the extract date | units | ≥ 0 | No |
| `dq_flags` | array of string | *Optional.* e.g. `price_restored_from_order_snapshots` | — | — | Absent on untouched documents |

## `orders` (one document = one customer order, with its lines and payment) — 1,479 documents

| Field | BSON type | Meaning | Format / units | Allowed values | Missing allowed? |
|---|---|---|---|---|---|
| `_id` | string | Order identifier (primary key) | `O` + 5 digits | unique | No |
| `customer_id` | string | **Reference** to `customers._id` | `C` + 4 digits | must exist in `customers` | No |
| `order_date` | date | Day the order was placed | UTC midnight | 2025-01-01 … 2026-11-30 | No |
| `status` | string | Order lifecycle state | — | Placed, Shipped, Delivered, Cancelled, Returned | No |
| `ship_city` | string | Delivery city | canonical spelling | the 10 cities, or **Unknown** | `Unknown` placeholder allowed |
| `items` | array of object | **Embedded** order lines (1 to 20; the data has 1 to 4) | — | — | No (at least one) |
| `items[].product_id` | string | **Reference** to `products._id` | `P` + 3 digits | must exist in `products` | No |
| `items[].qty` | int | Copies ordered on this line | units | ≥ 1 (data: 1–3) | No |
| `items[].unit_price` | int | Price of one copy **at order time** (deliberate snapshot of `products.price_inr`) | INR | ≥ 1 | No |
| `payment` | object | **Embedded** payment record (1:1 with the order) | — | — | No |
| `payment.method` | string | How the customer paid | — | UPI, Credit Card, Debit Card, Net Banking, COD, **Unknown** | `Unknown` placeholder allowed (10 orders) |
| `payment.discount_inr` | int | Coupon discount | INR | ≥ 0 (data: 0–15 % of subtotal) | No (0 = no coupon) |
| `payment.amount_inr` | int | Amount charged | INR | **= Σ(qty × unit_price) − discount_inr** (verified for every order) | No |
| `dq_flags` | array of string | *Optional.* `amount_recomputed`, `order_date_year_corrected`, `ship_city_imputed_from_customer_city` | — | — | Absent on untouched documents |

## Supporting collections

| Collection | Purpose | Documents |
|---|---|---|
| `orders_quarantine` | Orders that could not be trusted and were **moved, not deleted**. Same shape as `orders` plus `quarantine_reasons` (array: `orphan_customer_ref`, `orphan_product_ref`, `non_positive_qty`). | 21 |
| `cleaning_log` | One document per cleaning step: `step`, `entity`, `issue`, `rule`, `affected`. | 27 |
| `raw_customers`, `raw_products`, `raw_orders` | The data exactly as imported, before any change (kept as the audit trail). | 312 / 60 / 1,515 |

## Business rules the data must satisfy
1. Every `orders.customer_id` exists in `customers`; every `items[].product_id` exists in `products`.
2. `payment.amount_inr = Σ(qty × unit_price) − payment.discount_inr`.
3. `order_date` ≥ the customer's `joined_on`, and lies inside 2025-01-01 … 2026-11-30.
4. No two customers share an e-mail; no order is saved twice.
5. Quantities and prices are positive integers; text-typed numbers are not allowed.
