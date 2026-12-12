// 04_validators_indexes_crud.js - lock the clean collections down with $jsonSchema validators,
// add indexes, and demonstrate insert / update / delete (valid and invalid documents).
// Usage: mongosh "$MONGODB_URI" --quiet --file 04_validators_indexes_crud.js   (run from scripts/)
load("lib.js");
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

// ---------------------------------------------------------------- CRUD demo (test documents are removed again at the end)
function attempt(label, fn) {
  try { const r = fn(); print("  OK       " + label + " -> " + JSON.stringify(r)); }
  catch (e) { print("  REJECTED " + label + " -> " + (e.code === 121 ? "DocumentValidationFailure" : e.code === 11000 ? "DuplicateKey" : "error") + " (code " + e.code + ")"); }
}
print("\nCRUD demonstration:");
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
