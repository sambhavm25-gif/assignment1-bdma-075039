// 02_validate.js - data-quality profile (the checklist from the assignment page).
// Usage:  TARGET=raw   mongosh "$MONGODB_URI" --quiet --file 02_validate.js     (BEFORE cleaning)
//         TARGET=clean mongosh "$MONGODB_URI" --quiet --file 02_validate.js     (AFTER cleaning)
// Each check returns the number of offending records; writes ../outputs/validate_<target>.json.
load("lib.js");
const TARGET = process.env.TARGET === "clean" ? "clean" : "raw";
const P = TARGET === "raw"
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
print("Data-quality checks on the " + TARGET.toUpperCase() + " collections (" + Object.values(P).join(", ") + ")");
out.forEach(c => print(c.id.padEnd(5) + String(c.count).padStart(6) + "  " + c.check));
writeJSON("validate_" + TARGET + ".json", { target: TARGET, checks: out });
