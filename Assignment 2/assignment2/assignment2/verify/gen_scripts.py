import json, pipelines as P
dump = lambda x: json.dumps(x, indent=2)
def run(name, coll, pipe, note):
    return f"// {note}\nprint('--- {name} ---');\nprintjson(db.{coll}.aggregate({dump(pipe)}).toArray());\n\n"

hdr = "// Run with:  mongosh \"$MONGODB_URI\" --file scripts/{}\n// Database: bdma_a2   Collections: accounts (raw), accounts_clean (validated)\nuse('bdma_a2');\n\n"

# 01 import + validate + clean
s = hdr.format("01_validate_and_clean.js")
s += "// Import first (shell, not mongosh):\n//   mongoimport --uri \"$MONGODB_URI\" --db bdma_a2 --collection accounts --jsonArray --file data/accounts.json\n\n"
for k,(kind,q) in P.VALIDATION.items():
    if kind=="count":
        s += f"print('{k}:', db.accounts.countDocuments({dump(q)}));\n\n"
    else:
        s += f"print('{k}:'); printjson(db.accounts.aggregate({dump(q)}).toArray());\n\n"
s += """// CLEAN: no record is dropped (every check above is 0 except V9). Dates become real Date values and
// V9 records are FLAGGED, not deleted, because the balance may be genuine and needs investigation.
db.accounts.aggregate([
  { $addFields: {
      opened_date: { $dateFromString: { dateString: "$opened_date", format: "%Y-%m-%d" } },
      closed_nonzero_balance: { $and: [ { $eq: ["$account_status", "closed"] }, { $gt: ["$balance_inr", 0] } ] } } },
  { $out: "accounts_clean" }
]);

// AFTER-CLEANING CHECKS
print('clean count:', db.accounts_clean.countDocuments({}));
print('dates stored as Date:', db.accounts_clean.countDocuments({ opened_date: { $type: "date" } }));
print('flagged closed_nonzero_balance:', db.accounts_clean.countDocuments({ closed_nonzero_balance: true }));
print('total balance (raw vs clean):');
printjson(db.accounts.aggregate([{ $group: { _id: null, t: { $sum: "$balance_inr" } } }]).toArray());
printjson(db.accounts_clean.aggregate([{ $group: { _id: null, t: { $sum: "$balance_inr" } } }]).toArray());
db.accounts_clean.createIndex({ account_status: 1, branch_id: 1 });
db.accounts_clean.createIndex({ customer_id: 1 });
"""
open("../scripts/01_validate_and_clean.js","w").write(s)

s = hdr.format("02_problem1.js")
s += run("P1A dormant accounts and balance by branch","accounts_clean",P.P1A,"P1A. Ranked by rupees dormant (rates shown, but see README: rate gaps are within noise). Floor: branch must have >=100 accounts.")
s += run("P1B closed accounts still holding a balance, by branch","accounts_clean",P.P1B,"P1B. Closed accounts should hold zero. Numerator: closed AND balance>0.")
s += run("P1C status totals (reconciliation)","accounts_clean",P.P1C,"P1C. Must equal 1200 accounts and the V10 total balance.")
open("../scripts/02_problem1.js","w").write(s)

s = hdr.format("03_problem2.js")
s += run("P2A top 10 active customers","accounts_clean",P.P2A,"P2A. Customer roll-up first ($group on customer_id), then rank.")
s += run("P2B top 65 customers (top ~10% of 651)","accounts_clean",P.P2B,"P2B numerator: balance of the 65 largest active customers.")
s += run("P2B all active customers","accounts_clean",P.P2B_ALL,"P2B denominator: all active customers and balance.")
s += run("P2C segments by number of active accounts","accounts_clean",P.P2C,"P2C. Denominator for the average is customers, not accounts.")
s += run("P2D customers with active accounts in 2+ branches","accounts_clean",P.P2D,"P2D.")
open("../scripts/03_problem2.js","w").write(s)
