// Run: mongosh "$MONGODB_URI" --file queries/02_cleaning.js
// Edit names if yours differ. RAW = original import, CLEAN = cleaned collection.
const DBNAME='Banking_Analytics', RAW='Account', CLEAN='Account_clean';
db = db.getSiblingDB(DBNAME);

// No record is dropped. Dates become real Date values; closed accounts that still hold money are FLAGGED, not deleted.
db.getCollection(RAW).aggregate([
  { $addFields: {
      opened_date: { $dateFromString: { dateString: "$opened_date", format: "%Y-%m-%d" } },
      closed_nonzero_balance: { $and: [ { $eq: ["$account_status", "closed"] }, { $gt: ["$balance_inr", 0] } ] } } },
  { $out: CLEAN }
]);

// After-cleaning checks (compare with V1, V9, V10)
print('clean count:', db.getCollection(CLEAN).countDocuments({}));
print('opened_date stored as Date:', db.getCollection(CLEAN).countDocuments({ opened_date: { $type: "date" } }));
print('flagged closed_nonzero_balance:', db.getCollection(CLEAN).countDocuments({ closed_nonzero_balance: true }));
printjson(db.getCollection(RAW).aggregate([{ $group: { _id: null, raw_total: { $sum: "$balance_inr" } } }]).toArray());
printjson(db.getCollection(CLEAN).aggregate([{ $group: { _id: null, clean_total: { $sum: "$balance_inr" } } }]).toArray());
db.getCollection(CLEAN).createIndex({ account_status: 1, branch_id: 1 });
db.getCollection(CLEAN).createIndex({ customer_id: 1 });
