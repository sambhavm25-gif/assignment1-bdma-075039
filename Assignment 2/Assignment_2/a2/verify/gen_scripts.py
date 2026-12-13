import json, pipelines as P
dump=lambda x: json.dumps(x, indent=2)
H=("// Run: mongosh \"$MONGODB_URI\" --file queries/{}\n// Edit names if yours differ. RAW = original import, CLEAN = cleaned collection.\n"
   "const DBNAME='Banking_Analytics', RAW='Account', CLEAN='Account_clean';\ndb = db.getSiblingDB(DBNAME);\n\n")
def agg(name, coll, pipe, note):
    return f"// {note}\nprint('--- {name} ---');\nprintjson(db.getCollection({coll}).aggregate({dump(pipe)}).toArray());\n\n"
# 01 validation
s=H.format("01_validation.js")
for k,(kind,q) in P.VALIDATION.items():
    s+= (f"print('{k}:', db.getCollection(RAW).countDocuments({dump(q)}));\n\n" if kind=="count"
         else f"print('{k}:'); printjson(db.getCollection(RAW).aggregate({dump(q)}).toArray());\n\n")
s+='''// V11 / V12 reference integrity (an empty array means no unmatched accounts)
print('V11_accounts_without_customer:'); printjson(db.getCollection(RAW).aggregate([
  { $lookup: { from: "Customers", localField: "customer_id", foreignField: "customer_id", as: "c" } },
  { $match: { c: { $size: 0 } } }, { $count: "n" } ]).toArray());
print('V12_accounts_without_branch:'); printjson(db.getCollection(RAW).aggregate([
  { $lookup: { from: "Branches", localField: "branch_id", foreignField: "branch_id", as: "b" } },
  { $match: { b: { $size: 0 } } }, { $count: "n" } ]).toArray());
'''
open("../queries/01_validation.js","w").write(s)
# 02 cleaning
s=H.format("02_cleaning.js")+'''// No record is dropped. Dates become real Date values; closed accounts that still hold money are FLAGGED, not deleted.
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
'''
open("../queries/02_cleaning.js","w").write(s)
# 03 / 04
s=H.format("03_problem1_dormant_and_closed.js")
s+=agg("P1A dormant accounts and balance by branch","CLEAN",P.P1A,"P1A. Rank by rupees dormant. Volume floor: branch needs >=100 accounts (all 10 pass).")
s+=agg("P1B closed accounts still holding a balance, by branch","CLEAN",P.P1B,"P1B. Numerator: status=closed AND balance>0.")
s+=agg("P1C status totals (reconciliation)","CLEAN",P.P1C,"P1C. Must equal 1,200 accounts and the V10 total balance.")
open("../queries/03_problem1_dormant_and_closed.js","w").write(s)
s=H.format("04_problem2_customer_concentration.js")
s+=agg("P2A top 10 active customers","CLEAN",P.P2A,"P2A. Roll accounts up to customers first, then rank.")
s+=agg("P2B top 65 customers (about top 10% of 651)","CLEAN",P.P2B,"P2B numerator.")
s+=agg("P2B all active customers","CLEAN",P.P2B_ALL,"P2B denominator.")
s+=agg("P2C segments by number of active accounts","CLEAN",P.P2C,"P2C. Averages divide by customers, not accounts.")
s+=agg("P2D customers with active accounts in 2+ branches","CLEAN",P.P2D,"P2D.")
open("../queries/04_problem2_customer_concentration.js","w").write(s)
