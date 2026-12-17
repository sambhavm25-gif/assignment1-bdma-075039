# MongoDB queries, outputs and explanations

All 27 queries run against the **cleaned** database `bdma_a1` on MongoDB 7.0 (`queries.js`). The command shown is the exact function that was executed and the output is the real output of that run. Part 1 of `queries.js` (insert / update / delete, shown first below) demonstrates the write side; the validator and index definitions are in `clean_data.js`.

Notes for reading the outputs: dates print as ISO strings; `_id: 0` in a projection hides the key; money is INR.


## 0. Creating, inserting, updating, deleting

![CRUD output](screenshots/Q00.png)

The collections carry `$jsonSchema` validators and a unique e-mail index, so valid writes succeed and invalid ones are rejected (error code 121 = document validation failure, 11000 = duplicate key). Test documents are deleted again, so the counts return to 300 / 60 / 1,479.

```text
CRUD demonstration (valid and invalid writes against the validated collections):
  OK       insertOne valid customer C9001 -> true
  OK       insertMany 1 valid order O90001 (2 embedded items) -> {"0":"O90001"}
  OK       updateOne: set the order's real amount_inr -> 1
  REJECTED insertOne order with status 'Dispatched' (not allowed) -> DocumentValidationFailure (code 121)
  REJECTED insertOne order with qty = -1 -> DocumentValidationFailure (code 121)
  REJECTED insertOne order with order_date as text -> DocumentValidationFailure (code 121)
  REJECTED insertOne customer re-using an existing e-mail (unique index) -> DuplicateKey (code 11000)
  OK       deleteMany test orders -> 1
  OK       deleteOne test customer -> 1

Counts after the demo (must equal the cleaned totals): customers=300, products=60, orders=1479
```

## A. Look at the documents

### Q1. One customer document

![Q1 output](screenshots/Q01.png)
*findOne by _id.*

```js
db.customers.findOne({ _id: "C0001" })
```
```text
{"_id":"C0001","name":"Arjun Das","email":"arjun.das37@example.com","city":"Ahmedabad","joined_on":"2023-07-23T00:00:00.000Z","segment":"Premium"}
```
**What it shows.** A customer is a flat document of scalar fields. `joined_on` is a genuine BSON date (printed here as an ISO string); `email` and `city` are clean, canonical values.

### Q2. One order document (embedded items + payment)

![Q2 output](screenshots/Q02.png)
*findOne by _id; items[] and payment{} live inside the order.*

```js
db.orders.findOne({ _id: "O00001" })
```
```text
{"_id":"O00001","customer_id":"C0155","order_date":"2025-05-18T00:00:00.000Z","status":"Delivered","ship_city":"Lucknow","items":[{"product_id":"P003","qty":1,"unit_price":579}],"payment":{"method":"COD","discount_inr":52,"amount_inr":527}}
```
**What it shows.** An order is one self-contained document: `items[]` (embedded lines) and `payment{}` (embedded sub-document) travel with it, while `customer_id` is a *reference* to `customers`. `unit_price` is the price at order time; 579 - 52 discount = 527 = `amount_inr`.

### Q3. One product document

![Q3 output](screenshots/Q03.png)
*findOne by _id.*

```js
db.products.findOne({ _id: "P001" })
```
```text
{"_id":"P001","title":"The Golden Harvest","author":"Riya Mehta","category":"Academic","price_inr":1139,"stock":55}
```
**What it shows.** A product is a flat catalogue entry; `price_inr` and `stock` are integers.

### Q4. Collection sizes

![Q4 output](screenshots/Q04.png)
*countDocuments on every collection (clean data, quarantine, raw).*

```js
({ customers: db.customers.countDocuments(), products: db.products.countDocuments(), orders: db.orders.countDocuments(), orders_quarantine: db.orders_quarantine.countDocuments(), raw_orders: db.raw_orders.countDocuments() })
```
```text
{"customers":300,"products":60,"orders":1479,"orders_quarantine":21,"raw_orders":1515}
```
**What it shows.** The collection sizes reconcile with the cleaning log: 312 raw customers - 12 duplicates = 300; 1,515 raw orders = 1,479 clean + 21 quarantined + 15 duplicates removed.


## B. Filters, projections, sorting and counts

### Q5. Filter + projection + sort + limit

![Q5 output](screenshots/Q05.png)
*Premium customers in Delhi, name/e-mail only, alphabetical, first 5.*

```js
db.customers.find({ city: "Delhi", segment: "Premium" }, { _id: 0, name: 1, email: 1 }).sort({ name: 1 }).limit(5)
```
```text
{"name":"Arjun Mehta","email":"arjun.mehta3@example.com"}
{"name":"Arjun Sharma","email":"arjun.sharma68@example.com"}
{"name":"Diya Kapoor","email":"diya.kapoor44@example.com"}
{"name":"Meera Khan","email":"meera.khan36@example.com"}
{"name":"Neha Patel","email":"neha.patel62@example.com"}
```
**What it shows.** Filter (`city`, `segment`) + projection (`_id: 0`, keep only name/e-mail) + sort + limit. Only five of the matching customers are returned, alphabetically.

### Q6. Count with a filter

![Q6 output](screenshots/Q06.png)
*How many Premium customers are in Delhi?*

```js
db.customers.countDocuments({ city: "Delhi", segment: "Premium" })
```
```text
7
```
**What it shows.** `countDocuments` with the same filter: there are 7 Premium customers in Delhi, so Q5 showed 5 of 7.

### Q7. Sort descending on a number, with tie-break

![Q7 output](screenshots/Q07.png)
*Five most expensive Fiction books.*

```js
db.products.find({ category: "Fiction" }, { title: 1, price_inr: 1 }).sort({ price_inr: -1, title: 1 }).limit(5)
```
```text
{"_id":"P055","title":"The Hidden Voyage","price_inr":589}
{"_id":"P011","title":"The Broken Echo","price_inr":559}
{"_id":"P047","title":"The Lost Circuit","price_inr":509}
{"_id":"P037","title":"The Midnight Orchard","price_inr":479}
{"_id":"P019","title":"The Broken Archive","price_inr":469}
```
**What it shows.** Sorting on a number descending (`-1`) with a second key (`title`) to break ties deterministically. The dearest Fiction title is P055 at ₹589.

### Q8. Comparison operator ($lte)

![Q8 output](screenshots/Q08.png)
*Products that are nearly out of stock (stock <= 10), lowest stock first.*

```js
db.products.find({ stock: { $lte: 10 } }, { _id: 0, title: 1, stock: 1 }).sort({ stock: 1, title: 1 }).limit(5)
```
```text
{"title":"The Bright Season","stock":0}
{"title":"The Wandering Season","stock":1}
{"title":"The Burning Echo","stock":5}
{"title":"The Burning Empire","stock":5}
```
**What it shows.** `$lte` finds low-stock titles: exactly 4 products have 10 or fewer copies, and *The Bright Season* is out of stock (0) — a restocking list.

### Q9. Set membership ($in) and negation ($nin) with counts

![Q9 output](screenshots/Q09.png)
*Orders in progress vs. orders that were not completed.*

```js
({ in_progress: db.orders.countDocuments({ status: { $in: ["Placed", "Shipped"] } }), lost: db.orders.countDocuments({ status: { $in: ["Cancelled", "Returned"] } }), delivered: db.orders.countDocuments({ status: "Delivered" }) })
```
```text
{"in_progress":17,"lost":221,"delivered":1241}
```
**What it shows.** `$in` groups statuses. 17 + 221 + 1,241 = 1,479, so every order is accounted for. 221 orders (15 %) were cancelled or returned.

### Q10. distinct()

![Q10 output](screenshots/Q10.png)
*The controlled vocabularies after cleaning.*

```js
({ statuses: db.orders.distinct("status"), methods: db.orders.distinct("payment.method").sort(), cities: db.customers.distinct("city").sort() })
```
```text
{"statuses":["Cancelled","Delivered","Placed","Returned","Shipped"],"methods":["COD","Credit Card","Debit Card","Net Banking","UPI","Unknown"],"cities":["Ahmedabad","Bengaluru","Chennai","Delhi","Hyderabad","Jaipur","Kolkata","Lucknow","Mumbai","Pune","Unknown"]}
```
**What it shows.** `distinct()` proves the controlled vocabularies are clean: exactly 5 statuses, 5 payment methods (+ the placeholder `Unknown`) and 10 cities (+ `Unknown`) — none of the raw spelling variants survive.

### Q11. Date-range filter

![Q11 output](screenshots/Q11.png)
*Orders placed in November 2026 (half-open interval keeps 30 Nov in).*

```js
db.orders.countDocuments({ order_date: { $gte: ISODate("2026-11-01T00:00:00Z"), $lt: ISODate("2026-12-01T00:00:00Z") } })
```
```text
127
```
**What it shows.** A half-open date interval (`$gte` start, `$lt` next month) catches every moment of 30 November without an end-of-day trick: 127 orders in November 2026.

### Q12. Group + count

![Q12 output](screenshots/Q12.png)
*Number of orders per status (aggregation, $group).*

```js
db.orders.aggregate([{ $group: { _id: "$status", orders: { $sum: 1 } } }, { $sort: { orders: -1 } }])
```
```text
{"_id":"Delivered","orders":1241}
{"_id":"Returned","orders":114}
{"_id":"Cancelled","orders":107}
{"_id":"Shipped","orders":12}
{"_id":"Placed","orders":5}
```
**What it shows.** `$group` + `$sum: 1` is the aggregation form of a count-by-category: 1,241 + 114 + 107 + 12 + 5 = 1,479. Only 17 orders are still in progress because the data ends on 30 Nov 2026.


## C. Embedded documents and arrays

### Q13. Filter on an embedded document (dot notation)

![Q13 output](screenshots/Q13.png)
*Biggest UPI orders that used a coupon.*

```js
db.orders.find({ "payment.method": "UPI", "payment.discount_inr": { $gt: 0 } }, { customer_id: 1, "payment.discount_inr": 1, "payment.amount_inr": 1 }).sort({ "payment.amount_inr": -1 }).limit(5)
```
```text
{"_id":"O00619","customer_id":"C0027","payment":{"discount_inr":401,"amount_inr":4613}}
{"_id":"O01008","customer_id":"C0146","payment":{"discount_inr":399,"amount_inr":4037}}
{"_id":"O00911","customer_id":"C0193","payment":{"discount_inr":394,"amount_inr":3983}}
{"_id":"O01254","customer_id":"C0295","payment":{"discount_inr":432,"amount_inr":3883}}
{"_id":"O00484","customer_id":"C0167","payment":{"discount_inr":204,"amount_inr":3878}}
```
**What it shows.** Dot notation reaches inside the embedded `payment` document. These are the five biggest UPI orders that used a coupon (largest ₹4,613 after a ₹401 discount).

### Q14. Filter on an array of embedded documents ($elemMatch)

![Q14 output](screenshots/Q14.png)
*Orders that contain product P001 with quantity >= 2 on the SAME line.*

```js
({ orders: db.orders.countDocuments({ items: { $elemMatch: { product_id: "P001", qty: { $gte: 2 } } } }), sample_ids: db.orders.find({ items: { $elemMatch: { product_id: "P001", qty: { $gte: 2 } } } }, { _id: 1 }).sort({ _id: 1 }).limit(3).toArray().map(o => o._id) })
```
```text
{"orders":64,"sample_ids":["O00026","O00067","O00075"]}
```
**What it shows.** `$elemMatch` requires both conditions on the **same** line: 64 orders contain P001 with qty >= 2. Without `$elemMatch`, `{"items.product_id":"P001","items.qty":{$gte:2}}` could match an order where P001 has qty 1 and a *different* line has qty 2.

### Q15. Array size ($size)

![Q15 output](screenshots/Q15.png)
*Orders with exactly 4 line items.*

```js
db.orders.countDocuments({ items: { $size: 4 } })
```
```text
78
```
**What it shows.** `$size` counts array length: 78 orders (5 %) have four lines — consistent with the 1-4 line range in the data dictionary.


## D. Relationship-aware queries ($lookup across references)

### Q16. Order -> Customer ($lookup, referenced)

![Q16 output](screenshots/Q16.png)
*The five largest orders with the buyer's name, city and segment.*

```js
db.orders.aggregate([{ $sort: { "payment.amount_inr": -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "customers", localField: "customer_id", foreignField: "_id", as: "customer" } }, { $unwind: "$customer" }, { $project: { order_date: 1, status: 1, amount_inr: "$payment.amount_inr", buyer: "$customer.name", city: "$customer.city", segment: "$customer.segment" } }])
```
```text
{"_id":"O00623","order_date":"2026-04-10T00:00:00.000Z","status":"Delivered","amount_inr":6345,"buyer":"Pooja Reddy","city":"Bengaluru","segment":"Regular"}
{"_id":"O01139","order_date":"2026-07-18T00:00:00.000Z","status":"Delivered","amount_inr":5904,"buyer":"Meera Kapoor","city":"Ahmedabad","segment":"Regular"}
{"_id":"O00865","order_date":"2026-11-24T00:00:00.000Z","status":"Delivered","amount_inr":5653,"buyer":"Riya Bose","city":"Bengaluru","segment":"Regular"}
{"_id":"O00077","order_date":"2026-01-05T00:00:00.000Z","status":"Delivered","amount_inr":5553,"buyer":"Priya Malhotra","city":"Ahmedabad","segment":"Regular"}
{"_id":"O01176","order_date":"2026-03-10T00:00:00.000Z","status":"Delivered","amount_inr":5542,"buyer":"Ishita Khan","city":"Unknown","segment":"Regular"}
```
**What it shows.** `$lookup` follows the **reference** `customer_id` into `customers`; `$unwind` flattens the one-element result. The largest order is ₹6,345 by Pooja Reddy (Bengaluru). The row with city `Unknown` shows the legal placeholder from cleaning.

### Q17. Customer -> Orders (group, then $lookup)

![Q17 output](screenshots/Q17.png)
*Top 5 customers by spend on orders that were not cancelled or returned.*

```js
db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $group: { _id: "$customer_id", orders: { $sum: 1 }, spend_inr: { $sum: "$payment.amount_inr" } } }, { $sort: { spend_inr: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "customers", localField: "_id", foreignField: "_id", as: "c" } }, { $unwind: "$c" }, { $project: { name: "$c.name", city: "$c.city", segment: "$c.segment", orders: 1, spend_inr: 1 } }])
```
```text
{"_id":"C0090","orders":13,"spend_inr":28541,"name":"Rahul Bose","city":"Ahmedabad","segment":"Regular"}
{"_id":"C0068","orders":16,"spend_inr":24946,"name":"Vihaan Reddy","city":"Mumbai","segment":"Regular"}
{"_id":"C0076","orders":14,"spend_inr":22880,"name":"Diya Saxena","city":"Mumbai","segment":"Regular"}
{"_id":"C0220","orders":14,"spend_inr":21697,"name":"Neha Khan","city":"Hyderabad","segment":"Regular"}
{"_id":"C0035","orders":15,"spend_inr":21351,"name":"Riya Sharma","city":"Mumbai","segment":"Premium"}
```
**What it shows.** Group first, then look up the name only for the five winners (cheaper than joining every order). Rahul Bose (C0090) is the top spender at ₹28,541 over 13 completed orders. Cancelled/returned orders are excluded with `$nin`.

### Q18. Embedded items -> Product ($unwind + $lookup)

![Q18 output](screenshots/Q18.png)
*Units and line revenue (before coupons) by product category, completed orders only.*

```js
db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $unwind: "$items" }, { $lookup: { from: "products", localField: "items.product_id", foreignField: "_id", as: "p" } }, { $unwind: "$p" }, { $group: { _id: "$p.category", units: { $sum: "$items.qty" }, line_revenue_inr: { $sum: { $multiply: ["$items.qty", "$items.unit_price"] } } } }, { $sort: { line_revenue_inr: -1 } }])
```
```text
{"_id":"Academic","units":1132,"line_revenue_inr":1074498}
{"_id":"Non-Fiction","units":385,"line_revenue_inr":233815}
{"_id":"Fiction","units":588,"line_revenue_inr":233372}
{"_id":"Self-Help","units":472,"line_revenue_inr":209638}
{"_id":"Children","units":437,"line_revenue_inr":135523}
```
**What it shows.** The array of embedded lines is exploded with `$unwind`, each line joined to its product, then grouped by the *product's* category. Revenue is line value before coupons. Academic dominates (₹10.7 lakh) mainly because the synthetic generator made P001-P003 (all Academic) the best-sellers; read it as a demonstration of the query, not a real market insight.

### Q19. Best-selling titles

![Q19 output](screenshots/Q19.png)
*Top 5 products by units sold (completed orders).*

```js
db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $unwind: "$items" }, { $group: { _id: "$items.product_id", units: { $sum: "$items.qty" } } }, { $sort: { units: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "p" } }, { $unwind: "$p" }, { $project: { title: "$p.title", category: "$p.category", units: 1 } }])
```
```text
{"_id":"P001","units":276,"title":"The Golden Harvest","category":"Academic"}
{"_id":"P002","units":255,"title":"The Paper Signal","category":"Academic"}
{"_id":"P003","units":171,"title":"The Lost Orchard","category":"Academic"}
{"_id":"P004","units":156,"title":"The Distant Meadow","category":"Fiction"}
{"_id":"P006","units":140,"title":"The Glass Thread","category":"Self-Help"}
```
**What it shows.** Same pattern, grouped by product: P001 *The Golden Harvest* sold 276 copies on completed orders, followed by P002 and P003.

### Q20. Customers with no orders (anti-join)

![Q20 output](screenshots/Q20.png)
*Left join then keep customers whose orders[] is empty.*

```js
db.customers.aggregate([{ $lookup: { from: "orders", localField: "_id", foreignField: "customer_id", as: "o" } }, { $match: { o: { $size: 0 } } }, { $group: { _id: null, customers_without_orders: { $sum: 1 }, example_ids: { $push: "$_id" } } }, { $project: { _id: 0, customers_without_orders: 1, example_ids: { $slice: ["$example_ids", 5] } } }])
```
```text
{"customers_without_orders":16,"example_ids":["C0002","C0011","C0015","C0044","C0062"]}
```
**What it shows.** An anti-join: left-join orders, keep customers whose `o` array is empty. 16 of 300 customers (5 %) have never ordered.


## E. Integrity, reconciliation, quality and performance

### Q21. Referential integrity: orders -> customers

![Q21 output](screenshots/Q21.png)
*Left join; 'orphan' = order whose customer does not exist. Must be 0.*

```js
db.orders.aggregate([{ $lookup: { from: "customers", localField: "customer_id", foreignField: "_id", as: "c" } }, { $group: { _id: null, orders: { $sum: 1 }, orphan_orders: { $sum: { $cond: [{ $eq: [{ $size: "$c" }, 0] }, 1, 0] } } } }, { $project: { _id: 0 } }])
```
```text
{"orders":1479,"orphan_orders":0}
```
**What it shows.** Referential-integrity proof: of 1,479 orders, **0** have a customer that does not exist (before cleaning there were 9).

### Q22. Referential integrity: order items -> products

![Q22 output](screenshots/Q22.png)
*Same test for the embedded product references. Must be 0.*

```js
db.orders.aggregate([{ $unwind: "$items" }, { $lookup: { from: "products", localField: "items.product_id", foreignField: "_id", as: "p" } }, { $group: { _id: null, item_lines: { $sum: 1 }, orphan_lines: { $sum: { $cond: [{ $eq: [{ $size: "$p" }, 0] }, 1, 0] } } } }, { $project: { _id: 0 } }])
```
```text
{"item_lines":2591,"orphan_lines":0}
```
**What it shows.** The same proof for the embedded product references: of 2,591 order lines, **0** point to a missing product (before cleaning: 5 orders).

### Q23. Reconciling money

![Q23 output](screenshots/Q23.png)
*Recorded payment totals must equal the totals recomputed from the line items minus coupons.*

```js
db.orders.aggregate([{ $addFields: { calc: { $subtract: [{ $sum: { $map: { input: "$items", as: "i", in: { $multiply: ["$$i.qty", "$$i.unit_price"] } } } }, "$payment.discount_inr"] } } }, { $group: { _id: null, orders: { $sum: 1 }, recorded_total_inr: { $sum: "$payment.amount_inr" }, recomputed_total_inr: { $sum: "$calc" }, mismatching_orders: { $sum: { $cond: [{ $ne: ["$calc", "$payment.amount_inr"] }, 1, 0] } } } }, { $project: { _id: 0 } }])
```
```text
{"orders":1479,"recorded_total_inr":2124081,"recomputed_total_inr":2124081,"mismatching_orders":0}
```
**What it shows.** Reconciliation: the recorded payment total (₹21,24,081) equals the total recomputed from the line items minus coupons, and **0** orders mismatch (before cleaning: 10).

### Q24. What was quarantined, and why

![Q24 output](screenshots/Q24.png)
*orders_quarantine keeps the rejected orders with their reasons (nothing silently deleted).*

```js
db.orders_quarantine.aggregate([{ $unwind: "$quarantine_reasons" }, { $group: { _id: "$quarantine_reasons", orders: { $sum: 1 } } }, { $sort: { _id: 1 } }])
```
```text
{"_id":"non_positive_qty","orders":7}
{"_id":"orphan_customer_ref","orders":9}
{"_id":"orphan_product_ref","orders":5}
```
**What it shows.** The quarantine keeps the 21 rejected orders with the reason: 9 orphan customer, 5 orphan product, 7 non-positive quantity. They are preserved for follow-up, not discarded.

### Q25. Which documents carry a repair flag

![Q25 output](screenshots/Q25.png)
*dq_flags marks every value that was repaired or imputed rather than merely re-formatted.*

```js
({ orders: db.orders.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray(), customers: db.customers.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }]).toArray(), products: db.products.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }]).toArray() })
```
```text
{"orders":[{"_id":"amount_recomputed","n":10},{"_id":"order_date_year_corrected","n":6},{"_id":"ship_city_imputed_from_customer_city","n":14}],"customers":[{"_id":"joined_on_set_to_first_order_date","n":5}],"products":[{"_id":"price_restored_from_order_snapshots","n":2}]}
```
**What it shows.** Every repaired or imputed value is marked: 10 recomputed amounts, 6 corrected years, 14 imputed ship cities, 5 customer join dates, 2 restored prices. Values that were only *re-formatted* (case, date format) carry no flag.

### Q26. Index use (explain)

![Q26 output](screenshots/Q26.png)
*The customer-history query should use the compound index customer_recent, not a collection scan.*

```js
(() => { const e = db.orders.find({ customer_id: "C0001" }).sort({ order_date: -1 }).explain("executionStats"); const w = e.queryPlanner.winningPlan; return { plan: w.stage + " <- " + w.inputStage.stage, index: w.inputStage.indexName, keys_examined: e.executionStats.totalKeysExamined, docs_examined: e.executionStats.totalDocsExamined, returned: e.executionStats.nReturned, collection_size: db.orders.countDocuments() }; })()
```
```text
{"plan":"FETCH <- IXSCAN","index":"customer_recent","keys_examined":11,"docs_examined":11,"returned":11,"collection_size":1479}
```
**What it shows.** `explain("executionStats")`: the winning plan is FETCH over an IXSCAN on `customer_recent`; it examined 11 index keys and 11 documents out of 1,479 — no collection scan. Without the index MongoDB would read all 1,479 documents.

### Q27. Range / outlier scan

![Q27 output](screenshots/Q27.png)
*Min / max / average of the numeric and date fields, to look for implausible values before trusting any analysis.*

```js
({
    orders: db.orders.aggregate([{ $addFields: { max_qty: { $max: "$items.qty" }, disc_pct: { $multiply: [{ $divide: ["$payment.discount_inr", { $add: ["$payment.amount_inr", "$payment.discount_inr"] }] }, 100] } } },
      { $group: { _id: null, first_order: { $min: "$order_date" }, last_order: { $max: "$order_date" }, min_amount_inr: { $min: "$payment.amount_inr" }, avg_amount_inr: { $avg: "$payment.amount_inr" }, max_amount_inr: { $max: "$payment.amount_inr" }, max_qty_on_a_line: { $max: "$max_qty" }, max_discount_pct: { $max: "$disc_pct" } } },
      { $project: { _id: 0, first_order: 1, last_order: 1, min_amount_inr: 1, avg_amount_inr: { $round: ["$avg_amount_inr", 0] }, max_amount_inr: 1, max_qty_on_a_line: 1, max_discount_pct: { $round: ["$max_discount_pct", 1] } } }]).toArray()[0],
    products: db.products.aggregate([{ $group: { _id: null, min_price_inr: { $min: "$price_inr" }, max_price_inr: { $max: "$price_inr" }, min_stock: { $min: "$stock" }, max_stock: { $max: "$stock" } } }, { $project: { _id: 0 } }]).toArray()[0],
    customers: db.customers.aggregate([{ $group: { _id: null, first_joined: { $min: "$joined_on" }, last_joined: { $max: "$joined_on" } } }, { $project: { _id: 0 } }]).toArray()[0]
  })
```
```text
{"orders":{"first_order":"2025-01-02T00:00:00.000Z","last_order":"2026-11-30T00:00:00.000Z","min_amount_inr":151,"max_amount_inr":6345,"max_qty_on_a_line":3,"avg_amount_inr":1436,"max_discount_pct":15.1},"products":{"min_price_inr":159,"max_price_inr":1459,"min_stock":0,"max_stock":196},"customers":{"first_joined":"2023-01-01T00:00:00.000Z","last_joined":"2026-09-29T00:00:00.000Z"}}
```
**What it shows.** Range scan before trusting any analysis: orders run 2025-01-02 to 2026-11-30 (inside the allowed window), amounts ₹151-₹6,345 (mean ₹1,436), at most 3 copies per line, discounts up to 15 % (15.1 % is rounding of whole-rupee discounts), prices ₹159-₹1,459. No implausible values; no outlier was deleted.
