// clean_data.js - validate the RAW data, clean it, validate again, then lock the clean collections down.
// Run after loading data/*.json into raw_customers / raw_products / raw_orders (see README).
//   mongosh "$MONGODB_URI" --quiet --file clean_data.js
// Raw collections are never modified; the script rebuilds customers / products / orders on every run.


const DB_NAME = process.env.DB_NAME || "bdma_a1";

// ---- controlled vocabularies -------------------------------------------------------------
const CITIES = ["Delhi", "Mumbai", "Bengaluru", "Chennai", "Hyderabad", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Lucknow"];
const CITY_ALIASES = {            // lower-cased, trimmed spelling -> canonical city
  "delhi": "Delhi", "new delhi": "Delhi",
  "mumbai": "Mumbai", "bombay": "Mumbai",
  "bengaluru": "Bengaluru", "bangalore": "Bengaluru",
  "chennai": "Chennai", "madras": "Chennai",
  "hyderabad": "Hyderabad",
  "kolkata": "Kolkata", "calcutta": "Kolkata",
  "pune": "Pune", "ahmedabad": "Ahmedabad", "jaipur": "Jaipur", "lucknow": "Lucknow"
};
const SEGMENTS = ["Regular", "Premium"];
const CATEGORIES = ["Fiction", "Non-Fiction", "Academic", "Children", "Self-Help"];
const CATEGORY_ALIASES = {
  "fiction": "Fiction", "fictoin": "Fiction",                       // 'fictoin' = typo
  "non-fiction": "Non-Fiction", "non fiction": "Non-Fiction", "nonfiction": "Non-Fiction",
  "academic": "Academic", "academics": "Academic",
  "children": "Children", "children's": "Children", "kids": "Children",
  "self-help": "Self-Help", "self help": "Self-Help", "selfhelp": "Self-Help"
};
const STATUSES = ["Placed", "Shipped", "Delivered", "Cancelled", "Returned"];
const STATUS_ALIASES = {
  "placed": "Placed", "shipped": "Shipped", "delivered": "Delivered",
  "cancelled": "Cancelled", "canceled": "Cancelled", "returned": "Returned"
};
const METHODS = ["UPI", "Credit Card", "Debit Card", "Net Banking", "COD"];
const METHOD_ALIASES = {
  "upi": "UPI", "credit card": "Credit Card", "cc": "Credit Card", "debit card": "Debit Card",
  "net banking": "Net Banking", "netbanking": "Net Banking", "internet banking": "Net Banking",
  "cod": "COD", "cash on delivery": "COD"
};
const UNKNOWN = "Unknown";        // legal placeholder for a missing city / payment method
const DATE_MIN = new Date(Date.UTC(2025, 0, 1));    // first possible order date
const DATE_MAX = new Date(Date.UTC(2026, 10, 30));  // extract date

// ---- helpers ------------------------------------------------------------------------------
function blank(v) { return v === null || v === undefined || (typeof v === "string" && v.trim() === ""); }
function canon(map, v) { if (blank(v)) return null; const k = String(v).trim().toLowerCase(); return map[k] === undefined ? null : map[k]; }

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// Accepts a Date, 'YYYY-MM-DD', 'DD/MM/YYYY' or 'DD-Mon-YYYY'. Returns a UTC-midnight Date or null.
function parseDate(v) {
  if (v instanceof Date) return v;
  if (typeof v !== "string") return null;
  let y, m, d, x;
  const s = v.trim();
  if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) { y = +x[1]; m = +x[2] - 1; d = +x[3]; }
  else if ((x = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s))) { d = +x[1]; m = +x[2] - 1; y = +x[3]; }
  else if ((x = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(s))) { d = +x[1]; m = MONTHS[x[2].toLowerCase()]; y = +x[3]; }
  else return null;
  if (m === undefined) return null;
  const dt = new Date(Date.UTC(y, m, d));
  return (dt.getUTCFullYear() === y && dt.getUTCMonth() === m && dt.getUTCDate() === d) ? dt : null;
}
// Fix a transposed-digit year (2062 -> 2026) if that lands the date inside the valid window.
function fixYearTypo(dt) {
  const y = String(dt.getUTCFullYear());
  const alt = Number(y.slice(0, 2) + y.slice(2).split("").reverse().join(""));
  const c = new Date(Date.UTC(alt, dt.getUTCMonth(), dt.getUTCDate()));
  return (c >= DATE_MIN && c <= DATE_MAX) ? c : null;
}
// Numbers pass through; text such as "₹499", "1,299.00" or "12" is parsed; anything else -> null.
function toNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") { const n = parseFloat(v.replace(/[₹,\s]/g, "")); return isNaN(n) ? null : n; }
  const n = Number(v); return isNaN(n) ? null : n;
}
function normEmail(v) { return blank(v) ? null : String(v).trim().toLowerCase(); }
function isInt(v) { return v !== null && v !== undefined && typeof v !== "string" && Number.isInteger(Number(v)); }
function T(v) {            // BSON type name of a JS value as stored (for the 'type' checks)
  if (v === null) return "null"; if (v === undefined) return "missing";
  if (v instanceof Date) return "date"; if (Array.isArray(v)) return "array";
  if (typeof v === "string") return "string"; if (typeof v === "object") return v._bsontype ? v._bsontype.toLowerCase() : "object";
  return typeof v;
}

// ================================================================ PART 1: checks (used before AND after cleaning)
function checks(target) {
  const P = target === "raw"
    ? { customers: "raw_customers", products: "raw_products", orders: "raw_orders" }
    : { customers: "customers", products: "products", orders: "orders" };
  const d = db.getSiblingDB(DB_NAME);
const custs = d.getCollection(P.customers).find().toArray();
const prods = d.getCollection(P.products).find().toArray();
const ords = d.getCollection(P.orders).find().toArray();
const out = [];
const add = (id, entity, check, count) => out.push({ id, entity, check, count });

// ---------------- customers
add("C-01", "customers", "Documents in collection", custs.length);
const emailGroups = {};
custs.forEach(c => { const e = normEmail(c.email); if (e) emailGroups[e] = (emailGroups[e] || 0) + 1; });
add("C-02", "customers", "Duplicate customer records (extra copies sharing a normalised e-mail)",
    Object.values(emailGroups).reduce((a, n) => a + (n - 1), 0));
add("C-03", "customers", "E-mail missing or blank", custs.filter(c => blank(c.email)).length);
add("C-04", "customers", "City missing or blank", custs.filter(c => blank(c.city)).length);
add("C-05", "customers", "City present but not a canonical spelling", custs.filter(c => !blank(c.city) && !CITIES.includes(c.city) && c.city !== UNKNOWN).length);
add("C-06", "customers", "Segment not in {Regular, Premium}", custs.filter(c => !SEGMENTS.includes(c.segment)).length);
add("C-07", "customers", "joined_on not stored as a BSON date", custs.filter(c => !(c.joined_on instanceof Date)).length);
// first order per customer id (valid dates only)
const firstOrder = {};
ords.forEach(o => { const dt = parseDate(o.order_date); if (dt && dt >= DATE_MIN && dt <= DATE_MAX) { if (!firstOrder[o.customer_id] || dt < firstOrder[o.customer_id]) firstOrder[o.customer_id] = dt; } });
add("C-09", "customers", "City holds the placeholder 'Unknown' (legal, flags a missing city)", custs.filter(c => c.city === UNKNOWN).length);
add("C-08", "customers", "joined_on later than the customer's first order", custs.filter(c => { const j = parseDate(c.joined_on); return j && firstOrder[c._id] && j > firstOrder[c._id]; }).length);

// ---------------- products
add("P-01", "products", "Documents in collection", prods.length);
add("P-02", "products", "Category not a canonical spelling", prods.filter(p => !CATEGORIES.includes(p.category)).length);
add("P-03", "products", "price_inr stored as text", prods.filter(p => typeof p.price_inr === "string").length);
add("P-04", "products", "price_inr <= 0 or not numeric", prods.filter(p => { const n = toNum(p.price_inr); return n === null || n <= 0; }).length);
add("P-05", "products", "stock stored as text", prods.filter(p => typeof p.stock === "string").length);
add("P-06", "products", "Author missing (legal: anthologies / unknown)", prods.filter(p => blank(p.author)).length);
const pk = {}; prods.forEach(p => { const k = String(p.title).trim().toLowerCase() + "|" + String(p.author || "").trim().toLowerCase(); pk[k] = (pk[k] || 0) + 1; });
add("P-07", "products", "Duplicate products (same title + author)", Object.values(pk).reduce((a, n) => a + (n - 1), 0));

// ---------------- orders
add("O-01", "orders", "Documents in collection", ords.length);
const sig = {};
ords.forEach(o => {
  const dt = parseDate(o.order_date);
  const k = [o.customer_id, dt ? dt.getTime() : "x",
    (o.items || []).map(i => i.product_id + ":" + toNum(i.qty)).sort().join(","), toNum(o.payment && o.payment.amount_inr)].join("|");
  sig[k] = (sig[k] || 0) + 1;
});
add("O-02", "orders", "Duplicate orders (extra copies: same customer, date, items, amount)", Object.values(sig).reduce((a, n) => a + (n - 1), 0));
add("O-03", "orders", "order_date not stored as a BSON date", ords.filter(o => !(o.order_date instanceof Date)).length);
add("O-04", "orders", "order_date outside 2025-01-01..2026-11-30 (or unparseable)", ords.filter(o => { const dt = parseDate(o.order_date); return !dt || dt < DATE_MIN || dt > DATE_MAX; }).length);
add("O-05", "orders", "Status not in the allowed list", ords.filter(o => !STATUSES.includes(o.status)).length);
add("O-06", "orders", "Payment method present but not canonical", ords.filter(o => !blank(o.payment && o.payment.method) && ![...METHODS].includes(o.payment.method) && o.payment.method !== UNKNOWN).length);
add("O-07", "orders", "Payment method missing or blank", ords.filter(o => blank(o.payment && o.payment.method)).length);
add("O-08", "orders", "ship_city missing or blank", ords.filter(o => blank(o.ship_city)).length);
add("O-09", "orders", "ship_city present but not canonical", ords.filter(o => !blank(o.ship_city) && !CITIES.includes(o.ship_city) && o.ship_city !== UNKNOWN).length);
add("O-10", "orders", "Orders with an item quantity stored as text", ords.filter(o => (o.items || []).some(i => typeof i.qty === "string")).length);
add("O-11", "orders", "Orders with an item quantity <= 0", ords.filter(o => (o.items || []).some(i => { const q = toNum(i.qty); return q === null || q <= 0; })).length);
const custIds = new Set(custs.map(c => c._id)), prodIds = new Set(prods.map(p => p._id));
add("O-12", "orders", "customer_id with no matching customer (broken reference)", ords.filter(o => !custIds.has(o.customer_id)).length);
add("O-13", "orders", "Orders with an item whose product_id has no matching product", ords.filter(o => (o.items || []).some(i => !prodIds.has(i.product_id))).length);
add("O-14", "orders", "amount_inr != sum(qty x unit_price) - discount (orders with positive quantities)", ords.filter(o => {
  if ((o.items || []).some(i => { const q = toNum(i.qty); return q === null || q <= 0; })) return false;
  const sub = o.items.reduce((a, i) => a + toNum(i.qty) * toNum(i.unit_price), 0);
  return toNum(o.payment.amount_inr) !== sub - toNum(o.payment.discount_inr);
}).length);

add("O-15", "orders", "Payment method holds the placeholder 'Unknown' (legal, flags a missing method)", ords.filter(o => o.payment && o.payment.method === UNKNOWN).length);
out.sort((a, b) => (a.id[0] + a.id.slice(2)).localeCompare(b.id[0] + b.id.slice(2)));
print("Data-quality checks on the " + target.toUpperCase() + " collections (" + Object.values(P).join(", ") + ")");
out.forEach(c => print(c.id.padEnd(5) + String(c.count).padStart(6) + "  " + c.check));
  return out;
}

// ================================================================ PART 2: run the checks on the raw data
const rawChecks = checks("raw");

// ================================================================ PART 3: clean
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

// ================================================================ PART 4: run the checks again and compare
print("\n=== BEFORE vs AFTER ===");
const cleanChecks = checks("clean");
rawChecks.forEach((r, i) => print(r.id.padEnd(5) + String(r.count).padStart(6) + "  ->" + String(cleanChecks[i].count).padStart(6) + "   " + r.check));

// ================================================================ PART 5: validators + indexes
db = db.getSiblingDB(DB_NAME);

const money = { bsonType: "int", minimum: 0 };
const flags = { bsonType: "array", items: { bsonType: "string" } };

// ---------------------------------------------------------------- validators (collMod on existing collections)
db.runCommand({
  collMod: "customers", validationLevel: "strict", validationAction: "error",
  validator: { $jsonSchema: {
    bsonType: "object", required: ["_id", "name", "email", "city", "joined_on", "segment"], additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^C[0-9]{4}$" }, name: { bsonType: "string", minLength: 1 },
      email: { bsonType: ["string", "null"], pattern: "^[^@\\s]+@[^@\\s]+$" },
      city: { enum: CITIES.concat([UNKNOWN]) }, joined_on: { bsonType: "date" },
      segment: { enum: SEGMENTS }, dq_flags: flags } } }
});
db.runCommand({
  collMod: "products", validationLevel: "strict", validationAction: "error",
  validator: { $jsonSchema: {
    bsonType: "object", required: ["_id", "title", "author", "category", "price_inr", "stock"], additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^P[0-9]{3}$" }, title: { bsonType: "string", minLength: 1 },
      author: { bsonType: ["string", "null"] }, category: { enum: CATEGORIES },
      price_inr: { bsonType: "int", minimum: 1 }, stock: money, dq_flags: flags } } }
});
db.runCommand({
  collMod: "orders", validationLevel: "strict", validationAction: "error",
  validator: { $jsonSchema: {
    bsonType: "object", required: ["_id", "customer_id", "order_date", "status", "ship_city", "items", "payment"], additionalProperties: false,
    properties: {
      _id: { bsonType: "string", pattern: "^O[0-9]{5}$" }, customer_id: { bsonType: "string", pattern: "^C[0-9]{4}$" },
      order_date: { bsonType: "date" }, status: { enum: STATUSES }, ship_city: { enum: CITIES.concat([UNKNOWN]) },
      items: { bsonType: "array", minItems: 1, maxItems: 20, items: {
        bsonType: "object", required: ["product_id", "qty", "unit_price"], additionalProperties: false,
        properties: { product_id: { bsonType: "string", pattern: "^P[0-9]{3}$" }, qty: { bsonType: "int", minimum: 1 }, unit_price: { bsonType: "int", minimum: 1 } } } },
      payment: { bsonType: "object", required: ["method", "discount_inr", "amount_inr"], additionalProperties: false,
        properties: { method: { enum: METHODS.concat([UNKNOWN]) }, discount_inr: money, amount_inr: money } },
      dq_flags: flags } } }
});
print("Validators installed. Existing documents re-checked below (a conforming dataset returns 0 failures):");
["customers", "products", "orders"].forEach(n => {
  const bad = db.getCollection(n).countDocuments({ $nor: [db.getCollectionInfos({ name: n })[0].options.validator] });
  print("  " + n.padEnd(10) + " documents failing the validator: " + bad);
});

// ---------------------------------------------------------------- indexes
db.customers.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } }, name: "uniq_email" });
db.orders.createIndex({ customer_id: 1, order_date: -1 }, { name: "customer_recent" });
db.orders.createIndex({ order_date: 1 }, { name: "by_date" });
db.orders.createIndex({ "items.product_id": 1 }, { name: "by_product" });
db.products.createIndex({ category: 1 }, { name: "by_category" });
print("\nIndexes:");
["customers", "products", "orders"].forEach(n => db.getCollection(n).getIndexes().forEach(i => print("  " + n.padEnd(10) + i.name.padEnd(18) + JSON.stringify(i.key))));

