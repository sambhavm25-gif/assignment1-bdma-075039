// 03_clean.js - turn raw_* into clean customers / products / orders (+ orders_quarantine, cleaning_log).
// Raw collections are never modified; this script is idempotent (it rebuilds the clean ones each run).
// Usage: mongosh "$MONGODB_URI" --quiet --file 03_clean.js        (run from the scripts/ folder)
load("lib.js");
const d = db.getSiblingDB(DB_NAME);
const LOG = [];
function log(step, entity, issue, rule, affected) {
  LOG.push({ step, entity, issue, rule, affected });
  print(String(step).padStart(2) + " | " + entity.padEnd(9) + " | " + String(affected).padStart(5) + " | " + issue);
}
const SEGMENT_ALIASES = { regular: "Regular", premium: "Premium" };

// ---------------------------------------------------------------- 0. fresh working copies
["customers", "products", "orders", "orders_quarantine", "cleaning_log"].forEach(n => d.getCollection(n).drop());
["customers", "products", "orders"].forEach(n => d.getCollection("raw_" + n).aggregate([{ $match: {} }, { $out: n }]).toArray());
const C = d.customers, P = d.products, O = d.orders, Q = d.orders_quarantine;
const before = { customers: C.countDocuments(), products: P.countDocuments(), orders: O.countDocuments() };
print("Raw counts -> customers " + before.customers + ", products " + before.products + ", orders " + before.orders + "\n");

// ---------------------------------------------------------------- 1. CUSTOMERS: standardise values
let cnt = { name: 0, emailFmt: 0, emailMissing: 0, cityVariant: 0, cityMissing: 0, segment: 0, joined: 0 };
let ops = [];
C.find().forEach(c => {
  const set = {};
  if (typeof c.name === "string" && c.name !== c.name.trim()) { set.name = c.name.trim(); cnt.name++; }
  const e = normEmail(c.email);
  if (e === null) { if (c.email !== null) { set.email = null; } cnt.emailMissing++; }       // one explicit null for 'unknown'
  else if (e !== c.email) { set.email = e; cnt.emailFmt++; }
  const city = canon(CITY_ALIASES, c.city);
  if (blank(c.city)) { set.city = UNKNOWN; cnt.cityMissing++; }
  else if (city === null) { throw new Error("Unmapped city value: " + c.city); }
  else if (city !== c.city) { set.city = city; cnt.cityVariant++; }
  const seg = canon(SEGMENT_ALIASES, c.segment);
  if (seg === null) { throw new Error("Unmapped segment: " + c.segment); }
  if (seg !== c.segment) { set.segment = seg; cnt.segment++; }
  const j = parseDate(c.joined_on);
  if (j === null) { throw new Error("Unparseable joined_on: " + c.joined_on); }
  if (!(c.joined_on instanceof Date)) { set.joined_on = j; cnt.joined++; }
  if (Object.keys(set).length) ops.push({ updateOne: { filter: { _id: c._id }, update: { $set: set } } });
});
if (ops.length) C.bulkWrite(ops);
log(1, "customers", "E-mail had stray spaces / upper case", "trim + lower-case", cnt.emailFmt);
log(2, "customers", "E-mail missing/blank (kept, stored as explicit null)", "no value invented; legal per data dictionary", cnt.emailMissing);
log(3, "customers", "City spelling variants (Bangalore, Bombay, 'delhi', ...)", "map via CITY_ALIASES to canonical city", cnt.cityVariant);
log(4, "customers", "City missing/blank", "set to 'Unknown' (placeholder allowed by the data dictionary)", cnt.cityMissing);
log(5, "customers", "Segment case variants ('premium', 'REGULAR', ...)", "map to Regular / Premium", cnt.segment);
log(6, "customers", "joined_on stored as text in 3 formats", "parse ISO, DD/MM/YYYY, DD-Mon-YYYY -> BSON date (UTC midnight)", cnt.joined);

// ---------------------------------------------------------------- 2. CUSTOMERS: merge duplicates
let dupRecords = 0, repointed = 0;
const dupGroups = C.aggregate([{ $match: { email: { $ne: null } } },
  { $group: { _id: "$email", ids: { $push: "$_id" }, n: { $sum: 1 } } }, { $match: { n: { $gt: 1 } } }]).toArray();
dupGroups.forEach(g => {
  const ids = g.ids.sort(), survivor = ids[0], extras = ids.slice(1);
  extras.forEach(x => { repointed += O.updateMany({ customer_id: x }, { $set: { customer_id: survivor } }).modifiedCount; });
  dupRecords += C.deleteMany({ _id: { $in: extras } }).deletedCount;
});
log(7, "customers", "Duplicate customer records (same normalised e-mail, new id)", "keep lowest id, delete the copy", dupRecords);
log(8, "orders", "Orders that pointed at a duplicate customer id", "re-pointed to the surviving customer id", repointed);

// ---------------------------------------------------------------- 3. PRODUCTS
// unit_price snapshots on raw order items are the independent evidence for a product's real price
const snap = {};
d.raw_orders.find({}, { items: 1 }).forEach(o => (o.items || []).forEach(i => {
  const u = toNum(i.unit_price); if (u !== null && u > 0) { (snap[i.product_id] = snap[i.product_id] || {})[u] = ((snap[i.product_id] || {})[u] || 0) + 1; }
}));
let pc = { cat: 0, priceText: 0, priceFix: 0, stock: 0 };
ops = [];
P.find().forEach(p => {
  const set = {}, flags = [];
  const cat = canon(CATEGORY_ALIASES, p.category);
  if (cat === null) throw new Error("Unmapped category: " + p.category);
  if (cat !== p.category) { set.category = cat; pc.cat++; }
  let price = toNum(p.price_inr);
  if (typeof p.price_inr === "string") pc.priceText++;
  if (price === null || price <= 0) {
    const m = snap[p._id]; if (!m) throw new Error("No price evidence for " + p._id);
    price = Number(Object.keys(m).sort((a, b) => m[b] - m[a])[0]); flags.push("price_restored_from_order_snapshots"); pc.priceFix++;
  }
  if (typeof p.price_inr === "string" || flags.length) set.price_inr = NumberInt(Math.round(price));
  if (typeof p.stock === "string") { set.stock = NumberInt(toNum(p.stock)); pc.stock++; }
  if (blank(p.author) && p.author !== null) set.author = null;               // missing author -> explicit null (legal)
  const upd = { $set: set }; if (flags.length) upd.$addToSet = { dq_flags: { $each: flags } };
  if (Object.keys(set).length || flags.length) ops.push({ updateOne: { filter: { _id: p._id }, update: upd } });
});
if (ops.length) P.bulkWrite(ops);
log(9, "products", "Category spelling variants / typo ('Fictoin', 'Non Fiction', ...)", "map via CATEGORY_ALIASES", pc.cat);
log(10, "products", "price_inr stored as text ('\u20b9499', '499.00')", "strip symbol, parse, store as int", pc.priceText);
log(11, "products", "Negative price (sign error)", "restore from the modal unit_price on that product's order lines; flag dq_flags", pc.priceFix);
log(12, "products", "stock stored as text", "convert to int", pc.stock);
log(13, "products", "Author missing (kept: legal value)", "no change except one explicit null", P.countDocuments({ author: null }));

// ---------------------------------------------------------------- 4. ORDERS: standardise
let oc = { date: 0, typo: 0, status: 0, method: 0, methodMissing: 0, shipVariant: 0, qtyText: 0, unparse: 0 };
ops = [];
O.find().forEach(o => {
  const set = {}, flags = [];
  let dt = parseDate(o.order_date);
  if (dt === null) { oc.unparse++; }
  else {
    if (dt < DATE_MIN || dt > DATE_MAX) { const f = fixYearTypo(dt); if (f) { dt = f; flags.push("order_date_year_corrected"); oc.typo++; } }
    if (!(o.order_date instanceof Date)) oc.date++;
    set.order_date = dt;
  }
  const st = canon(STATUS_ALIASES, o.status);
  if (st === null) throw new Error("Unmapped status: " + o.status);
  if (st !== o.status) { set.status = st; oc.status++; }
  const pay = o.payment || {};
  const m = canon(METHOD_ALIASES, pay.method);
  if (blank(pay.method)) { set["payment.method"] = UNKNOWN; oc.methodMissing++; }
  else if (m === null) throw new Error("Unmapped method: " + pay.method);
  else if (m !== pay.method) { set["payment.method"] = m; oc.method++; }
  if (blank(o.ship_city)) { set.ship_city = null; }                                  // filled in step 7 (needs customer city)
  else { const sc = canon(CITY_ALIASES, o.ship_city); if (sc === null) throw new Error("Unmapped ship_city: " + o.ship_city); if (sc !== o.ship_city) { set.ship_city = sc; oc.shipVariant++; } }
  if ((o.items || []).some(i => typeof i.qty === "string")) oc.qtyText++;
  set.items = o.items.map(i => ({ product_id: i.product_id, qty: NumberInt(toNum(i.qty)), unit_price: NumberInt(toNum(i.unit_price)) }));
  set["payment.discount_inr"] = NumberInt(toNum(pay.discount_inr));
  set["payment.amount_inr"] = NumberInt(toNum(pay.amount_inr));
  const upd = { $set: set }; if (flags.length) upd.$addToSet = { dq_flags: { $each: flags } };
  ops.push({ updateOne: { filter: { _id: o._id }, update: upd } });
});
O.bulkWrite(ops);
if (oc.unparse) throw new Error("Unparseable order dates: " + oc.unparse);
log(14, "orders", "order_date stored as text in 3 formats", "parse -> BSON date (UTC midnight)", oc.date);
log(15, "orders", "order_date year typo 2062 (transposed 2026)", "swap last two year digits when result lies in 2025-01-01..2026-11-30; flag dq_flags", oc.typo);
log(16, "orders", "Status case/spelling variants ('delivered', 'canceled', ...)", "map via STATUS_ALIASES", oc.status);
log(17, "orders", "Payment method variants ('upi', 'CC', 'Cash on Delivery', ...)", "map via METHOD_ALIASES", oc.method);
log(18, "orders", "Payment method missing", "set to 'Unknown' (legal placeholder)", oc.methodMissing);
log(19, "orders", "ship_city spelling variants", "map via CITY_ALIASES", oc.shipVariant);
log(20, "orders", "Item quantity stored as text", "convert to int", oc.qtyText);

// ---------------------------------------------------------------- 5. ORDERS: remove double-submissions
const seen = {}; const dupIds = [];
O.find().sort({ _id: 1 }).forEach(o => {
  const k = [o.customer_id, o.order_date.getTime(), o.items.map(i => i.product_id + ":" + i.qty).sort().join(","), o.payment.amount_inr].join("|");
  if (seen[k]) dupIds.push(o._id); else seen[k] = o._id;
});
const dupDel = dupIds.length ? O.deleteMany({ _id: { $in: dupIds } }).deletedCount : 0;
log(21, "orders", "Duplicate orders (same customer, date, items, amount)", "keep lowest _id, delete the copy", dupDel);

// ---------------------------------------------------------------- 6. ORDERS: quarantine unusable rows
const custIds = new Set(C.distinct("_id")), prodIds = new Set(P.distinct("_id"));
const qc = { orphanCustomer: 0, orphanProduct: 0, badQty: 0 }; const qDocs = [], qIds = [];
O.find().forEach(o => {
  const reasons = [];
  if (!custIds.has(o.customer_id)) { reasons.push("orphan_customer_ref"); qc.orphanCustomer++; }
  if (o.items.some(i => !prodIds.has(i.product_id))) { reasons.push("orphan_product_ref"); qc.orphanProduct++; }
  if (o.items.some(i => i.qty <= 0)) { reasons.push("non_positive_qty"); qc.badQty++; }
  if (reasons.length) { o.quarantine_reasons = reasons; qDocs.push(o); qIds.push(o._id); }
});
if (qDocs.length) { Q.insertMany(qDocs); O.deleteMany({ _id: { $in: qIds } }); }
log(22, "orders", "customer_id matches no customer (broken reference)", "moved to orders_quarantine, not deleted", qc.orphanCustomer);
log(23, "orders", "Item product_id matches no product (broken reference)", "moved to orders_quarantine, not deleted", qc.orphanProduct);
log(24, "orders", "Item quantity <= 0", "moved to orders_quarantine, not deleted", qc.badQty);

// ---------------------------------------------------------------- 7. ORDERS: totals + missing ship_city
let amtFix = 0, shipFill = 0; ops = [];
O.find().forEach(o => {
  const set = {}, flags = [];
  const sub = o.items.reduce((a, i) => a + i.qty * i.unit_price, 0), exp = sub - o.payment.discount_inr;
  if (o.payment.amount_inr !== exp) { set["payment.amount_inr"] = NumberInt(exp); flags.push("amount_recomputed"); amtFix++; }
  if (o.ship_city === null) { const cc = C.findOne({ _id: o.customer_id }, { city: 1 }).city; set.ship_city = cc; flags.push("ship_city_imputed_from_customer_city"); shipFill++; }
  if (Object.keys(set).length) { const upd = { $set: set }; if (flags.length) upd.$addToSet = { dq_flags: { $each: flags } }; ops.push({ updateOne: { filter: { _id: o._id }, update: upd } }); }
});
if (ops.length) O.bulkWrite(ops);
log(25, "orders", "payment.amount_inr != sum(qty x unit_price) - discount", "recompute from the line items (authoritative); flag dq_flags", amtFix);
log(26, "orders", "ship_city missing", "impute customer's city (assumption: ship to home city); flag dq_flags", shipFill);

// ---------------------------------------------------------------- 8. CUSTOMERS: joined_on vs first order
const first = {}; O.aggregate([{ $group: { _id: "$customer_id", first: { $min: "$order_date" } } }]).forEach(r => first[r._id] = r.first);
let jfix = 0; ops = [];
C.find().forEach(c => { if (first[c._id] && c.joined_on > first[c._id]) { ops.push({ updateOne: { filter: { _id: c._id }, update: { $set: { joined_on: first[c._id] }, $addToSet: { dq_flags: "joined_on_set_to_first_order_date" } } } }); jfix++; } });
if (ops.length) C.bulkWrite(ops);
log(27, "customers", "joined_on later than the customer's first order", "set joined_on = date of first order; flag dq_flags", jfix);

// ---------------------------------------------------------------- reconciliation + log
const after = { customers: C.countDocuments(), products: P.countDocuments(), orders: O.countDocuments(), quarantine: Q.countDocuments() };
const recon = {
  customers: before.customers + " raw - " + dupRecords + " duplicates = " + after.customers,
  orders: before.orders + " raw - " + dupDel + " duplicates - " + after.quarantine + " quarantined = " + after.orders,
  orders_balance_ok: before.orders - dupDel - after.quarantine === after.orders,
  customers_balance_ok: before.customers - dupRecords === after.customers
};
print("\nReconciliation:"); printjson(recon);
d.cleaning_log.insertMany(LOG.map(l => Object.assign({}, l)));
writeJSON("cleaning_actions.json", { before, after, reconciliation: recon, steps: LOG });
