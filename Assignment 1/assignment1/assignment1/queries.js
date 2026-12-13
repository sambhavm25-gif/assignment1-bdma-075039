// queries.js - MongoDB demonstration on the CLEAN database: insert/update/delete, then 27 read queries.
// Run after clean_data.js:   mongosh "$MONGODB_URI" --quiet --file queries.js
// Each query is a function: its source text is printed, then the same function runs, so the command
// you read in the output is exactly what produced the result.
const DB_NAME = process.env.DB_NAME || "bdma_a1";
db = db.getSiblingDB(DB_NAME);

// ================================================================ PART 1: create / insert / update / delete
function attempt(label, fn) {
  try { const r = fn(); print("  OK       " + label + " -> " + JSON.stringify(r)); }
  catch (e) { print("  REJECTED " + label + " -> " + (e.code === 121 ? "DocumentValidationFailure" : e.code === 11000 ? "DuplicateKey" : "error") + " (code " + e.code + ")"); }
}
print("CRUD demonstration (valid and invalid writes against the validated collections):");
attempt("insertOne valid customer C9001", () => db.customers.insertOne({ _id: "C9001", name: "Test Reader", email: "test.reader@example.com", city: "Pune", joined_on: new Date("2026-12-01T00:00:00Z"), segment: "Regular" }).acknowledged);
attempt("insertMany 1 valid order O90001 (2 embedded items)", () => db.orders.insertMany([{ _id: "O90001", customer_id: "C9001", order_date: new Date("2026-12-02T00:00:00Z"), status: "Placed", ship_city: "Pune",
  items: [{ product_id: "P001", qty: NumberInt(2), unit_price: NumberInt(db.products.findOne({ _id: "P001" }).price_inr) }, { product_id: "P002", qty: NumberInt(1), unit_price: NumberInt(db.products.findOne({ _id: "P002" }).price_inr) }],
  payment: { method: "UPI", discount_inr: NumberInt(0), amount_inr: NumberInt(0) } }]).insertedIds);
attempt("updateOne: set the order's real amount_inr", () => {
  const o = db.orders.findOne({ _id: "O90001" }); const amt = o.items.reduce((a, i) => a + i.qty * i.unit_price, 0);
  return db.orders.updateOne({ _id: "O90001" }, { $set: { "payment.amount_inr": NumberInt(amt) } }).modifiedCount; });
attempt("insertOne order with status 'Dispatched' (not allowed)", () => db.orders.insertOne({ _id: "O90002", customer_id: "C9001", order_date: new Date(), status: "Dispatched", ship_city: "Pune", items: [{ product_id: "P001", qty: NumberInt(1), unit_price: NumberInt(100) }], payment: { method: "UPI", discount_inr: NumberInt(0), amount_inr: NumberInt(100) } }));
attempt("insertOne order with qty = -1", () => db.orders.insertOne({ _id: "O90003", customer_id: "C9001", order_date: new Date(), status: "Placed", ship_city: "Pune", items: [{ product_id: "P001", qty: NumberInt(-1), unit_price: NumberInt(100) }], payment: { method: "UPI", discount_inr: NumberInt(0), amount_inr: NumberInt(100) } }));
attempt("insertOne order with order_date as text", () => db.orders.insertOne({ _id: "O90004", customer_id: "C9001", order_date: "02/12/2026", status: "Placed", ship_city: "Pune", items: [{ product_id: "P001", qty: NumberInt(1), unit_price: NumberInt(100) }], payment: { method: "UPI", discount_inr: NumberInt(0), amount_inr: NumberInt(100) } }));
attempt("insertOne customer re-using an existing e-mail (unique index)", () => db.customers.insertOne({ _id: "C9002", name: "Copy Cat", email: db.customers.findOne({ _id: "C0001" }).email, city: "Delhi", joined_on: new Date(), segment: "Regular" }));
attempt("deleteMany test orders", () => db.orders.deleteMany({ _id: /^O9000/ }).deletedCount);
attempt("deleteOne test customer", () => db.customers.deleteOne({ _id: "C9001" }).deletedCount);
print("\nCounts after the demo (must equal the cleaned totals): customers=" + db.customers.countDocuments() + ", products=" + db.products.countDocuments() + ", orders=" + db.orders.countDocuments());

// ================================================================ PART 2: queries
let QN = 0;
function q(title, purpose, fn) {
  QN++;
  const cmd = fn.toString().replace(/^\(\) => /, "");
  print("\n=== Q" + QN + ". " + title + " ===");
  print("// " + purpose);
  print(cmd.trim());
  let r = fn();
  if (r && typeof r.toArray === "function") r = r.toArray();
  print("// result:");
  if (Array.isArray(r)) { if (r.length === 0) print("[]  (no documents)"); r.forEach(x => print(JSON.stringify(x))); }
  else print(JSON.stringify(r));
}

// ----------------------------------------------------------------------------- A. look at the documents
q("One customer document", "findOne by _id.", () => db.customers.findOne({ _id: "C0001" }));
q("One order document (embedded items + payment)", "findOne by _id; items[] and payment{} live inside the order.", () => db.orders.findOne({ _id: "O00001" }));
q("One product document", "findOne by _id.", () => db.products.findOne({ _id: "P001" }));
q("Collection sizes", "countDocuments on every collection (clean data, quarantine, raw).",
  () => ({ customers: db.customers.countDocuments(), products: db.products.countDocuments(), orders: db.orders.countDocuments(), orders_quarantine: db.orders_quarantine.countDocuments(), raw_orders: db.raw_orders.countDocuments() }));

// ----------------------------------------------------------------------------- B. filters, projections, sorting, counts
q("Filter + projection + sort + limit", "Premium customers in Delhi, name/e-mail only, alphabetical, first 5.",
  () => db.customers.find({ city: "Delhi", segment: "Premium" }, { _id: 0, name: 1, email: 1 }).sort({ name: 1 }).limit(5));
q("Count with a filter", "How many Premium customers are in Delhi?", () => db.customers.countDocuments({ city: "Delhi", segment: "Premium" }));
q("Sort descending on a number, with tie-break", "Five most expensive Fiction books.",
  () => db.products.find({ category: "Fiction" }, { title: 1, price_inr: 1 }).sort({ price_inr: -1, title: 1 }).limit(5));
q("Comparison operator ($lte)", "Products that are nearly out of stock (stock <= 10), lowest stock first.",
  () => db.products.find({ stock: { $lte: 10 } }, { _id: 0, title: 1, stock: 1 }).sort({ stock: 1, title: 1 }).limit(5));
q("Set membership ($in) and negation ($nin) with counts", "Orders in progress vs. orders that were not completed.",
  () => ({ in_progress: db.orders.countDocuments({ status: { $in: ["Placed", "Shipped"] } }), lost: db.orders.countDocuments({ status: { $in: ["Cancelled", "Returned"] } }), delivered: db.orders.countDocuments({ status: "Delivered" }) }));
q("distinct()", "The controlled vocabularies after cleaning.",
  () => ({ statuses: db.orders.distinct("status"), methods: db.orders.distinct("payment.method").sort(), cities: db.customers.distinct("city").sort() }));
q("Date-range filter", "Orders placed in November 2026 (half-open interval keeps 30 Nov in).",
  () => db.orders.countDocuments({ order_date: { $gte: ISODate("2026-11-01T00:00:00Z"), $lt: ISODate("2026-12-01T00:00:00Z") } }));
q("Group + count", "Number of orders per status (aggregation, $group).",
  () => db.orders.aggregate([{ $group: { _id: "$status", orders: { $sum: 1 } } }, { $sort: { orders: -1 } }]));

// ----------------------------------------------------------------------------- C. embedded documents / arrays
q("Filter on an embedded document (dot notation)", "Biggest UPI orders that used a coupon.",
  () => db.orders.find({ "payment.method": "UPI", "payment.discount_inr": { $gt: 0 } }, { customer_id: 1, "payment.discount_inr": 1, "payment.amount_inr": 1 }).sort({ "payment.amount_inr": -1 }).limit(5));
q("Filter on an array of embedded documents ($elemMatch)", "Orders that contain product P001 with quantity >= 2 on the SAME line.",
  () => ({ orders: db.orders.countDocuments({ items: { $elemMatch: { product_id: "P001", qty: { $gte: 2 } } } }), sample_ids: db.orders.find({ items: { $elemMatch: { product_id: "P001", qty: { $gte: 2 } } } }, { _id: 1 }).sort({ _id: 1 }).limit(3).toArray().map(o => o._id) }));
q("Array size ($size)", "Orders with exactly 4 line items.", () => db.orders.countDocuments({ items: { $size: 4 } }));

// ----------------------------------------------------------------------------- D. relationship-aware queries
q("Order -> Customer ($lookup, referenced)", "The five largest orders with the buyer's name, city and segment.",
  () => db.orders.aggregate([{ $sort: { "payment.amount_inr": -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "customers", localField: "customer_id", foreignField: "_id", as: "customer" } }, { $unwind: "$customer" }, { $project: { order_date: 1, status: 1, amount_inr: "$payment.amount_inr", buyer: "$customer.name", city: "$customer.city", segment: "$customer.segment" } }]));
q("Customer -> Orders (group, then $lookup)", "Top 5 customers by spend on orders that were not cancelled or returned.",
  () => db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $group: { _id: "$customer_id", orders: { $sum: 1 }, spend_inr: { $sum: "$payment.amount_inr" } } }, { $sort: { spend_inr: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "customers", localField: "_id", foreignField: "_id", as: "c" } }, { $unwind: "$c" }, { $project: { name: "$c.name", city: "$c.city", segment: "$c.segment", orders: 1, spend_inr: 1 } }]));
q("Embedded items -> Product ($unwind + $lookup)", "Units and line revenue (before coupons) by product category, completed orders only.",
  () => db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $unwind: "$items" }, { $lookup: { from: "products", localField: "items.product_id", foreignField: "_id", as: "p" } }, { $unwind: "$p" }, { $group: { _id: "$p.category", units: { $sum: "$items.qty" }, line_revenue_inr: { $sum: { $multiply: ["$items.qty", "$items.unit_price"] } } } }, { $sort: { line_revenue_inr: -1 } }]));
q("Best-selling titles", "Top 5 products by units sold (completed orders).",
  () => db.orders.aggregate([{ $match: { status: { $nin: ["Cancelled", "Returned"] } } }, { $unwind: "$items" }, { $group: { _id: "$items.product_id", units: { $sum: "$items.qty" } } }, { $sort: { units: -1, _id: 1 } }, { $limit: 5 }, { $lookup: { from: "products", localField: "_id", foreignField: "_id", as: "p" } }, { $unwind: "$p" }, { $project: { title: "$p.title", category: "$p.category", units: 1 } }]));
q("Customers with no orders (anti-join)", "Left join then keep customers whose orders[] is empty.",
  () => db.customers.aggregate([{ $lookup: { from: "orders", localField: "_id", foreignField: "customer_id", as: "o" } }, { $match: { o: { $size: 0 } } }, { $group: { _id: null, customers_without_orders: { $sum: 1 }, example_ids: { $push: "$_id" } } }, { $project: { _id: 0, customers_without_orders: 1, example_ids: { $slice: ["$example_ids", 5] } } }]));

// ----------------------------------------------------------------------------- E. integrity + reconciliation (post-cleaning proof)
q("Referential integrity: orders -> customers", "Left join; 'orphan' = order whose customer does not exist. Must be 0.",
  () => db.orders.aggregate([{ $lookup: { from: "customers", localField: "customer_id", foreignField: "_id", as: "c" } }, { $group: { _id: null, orders: { $sum: 1 }, orphan_orders: { $sum: { $cond: [{ $eq: [{ $size: "$c" }, 0] }, 1, 0] } } } }, { $project: { _id: 0 } }]));
q("Referential integrity: order items -> products", "Same test for the embedded product references. Must be 0.",
  () => db.orders.aggregate([{ $unwind: "$items" }, { $lookup: { from: "products", localField: "items.product_id", foreignField: "_id", as: "p" } }, { $group: { _id: null, item_lines: { $sum: 1 }, orphan_lines: { $sum: { $cond: [{ $eq: [{ $size: "$p" }, 0] }, 1, 0] } } } }, { $project: { _id: 0 } }]));
q("Reconciling money", "Recorded payment totals must equal the totals recomputed from the line items minus coupons.",
  () => db.orders.aggregate([{ $addFields: { calc: { $subtract: [{ $sum: { $map: { input: "$items", as: "i", in: { $multiply: ["$$i.qty", "$$i.unit_price"] } } } }, "$payment.discount_inr"] } } }, { $group: { _id: null, orders: { $sum: 1 }, recorded_total_inr: { $sum: "$payment.amount_inr" }, recomputed_total_inr: { $sum: "$calc" }, mismatching_orders: { $sum: { $cond: [{ $ne: ["$calc", "$payment.amount_inr"] }, 1, 0] } } } }, { $project: { _id: 0 } }]));
q("What was quarantined, and why", "orders_quarantine keeps the rejected orders with their reasons (nothing silently deleted).",
  () => db.orders_quarantine.aggregate([{ $unwind: "$quarantine_reasons" }, { $group: { _id: "$quarantine_reasons", orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]));
q("Which documents carry a repair flag", "dq_flags marks every value that was repaired or imputed rather than merely re-formatted.",
  () => ({ orders: db.orders.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }, { $sort: { _id: 1 } }]).toArray(), customers: db.customers.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }]).toArray(), products: db.products.aggregate([{ $unwind: "$dq_flags" }, { $group: { _id: "$dq_flags", n: { $sum: 1 } } }]).toArray() }));
q("Index use (explain)", "The customer-history query should use the compound index customer_recent, not a collection scan.",
  () => (() => { const e = db.orders.find({ customer_id: "C0001" }).sort({ order_date: -1 }).explain("executionStats"); const w = e.queryPlanner.winningPlan; return { plan: w.stage + " <- " + w.inputStage.stage, index: w.inputStage.indexName, keys_examined: e.executionStats.totalKeysExamined, docs_examined: e.executionStats.totalDocsExamined, returned: e.executionStats.nReturned, collection_size: db.orders.countDocuments() }; })());

q("Range / outlier scan", "Min / max / average of the numeric and date fields, to look for implausible values before trusting any analysis.",
  () => ({
    orders: db.orders.aggregate([{ $addFields: { max_qty: { $max: "$items.qty" }, disc_pct: { $multiply: [{ $divide: ["$payment.discount_inr", { $add: ["$payment.amount_inr", "$payment.discount_inr"] }] }, 100] } } },
      { $group: { _id: null, first_order: { $min: "$order_date" }, last_order: { $max: "$order_date" }, min_amount_inr: { $min: "$payment.amount_inr" }, avg_amount_inr: { $avg: "$payment.amount_inr" }, max_amount_inr: { $max: "$payment.amount_inr" }, max_qty_on_a_line: { $max: "$max_qty" }, max_discount_pct: { $max: "$disc_pct" } } },
      { $project: { _id: 0, first_order: 1, last_order: 1, min_amount_inr: 1, avg_amount_inr: { $round: ["$avg_amount_inr", 0] }, max_amount_inr: 1, max_qty_on_a_line: 1, max_discount_pct: { $round: ["$max_discount_pct", 1] } } }]).toArray()[0],
    products: db.products.aggregate([{ $group: { _id: null, min_price_inr: { $min: "$price_inr" }, max_price_inr: { $max: "$price_inr" }, min_stock: { $min: "$stock" }, max_stock: { $max: "$stock" } } }, { $project: { _id: 0 } }]).toArray()[0],
    customers: db.customers.aggregate([{ $group: { _id: null, first_joined: { $min: "$joined_on" }, last_joined: { $max: "$joined_on" } } }, { $project: { _id: 0 } }]).toArray()[0]
  }));

