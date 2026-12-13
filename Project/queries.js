// mongosh: mongosh "$MONGO_URI" --file queries.js   (db: banking_analytics)
// Import first: mongoimport --db banking_analytics --collection <name> --file <name>.json --jsonArray
// Python (analysis.py) is the reference result; each query below should reconcile to results.json.
db = db.getSiblingDB("banking_analytics");
const SNAP = new Date("2026-10-07");

// P1 Accounts: dormant + closed money by branch (expect 110 accounts, 19,703,516.15 INR)
printjson(db.accounts.aggregate([
 {$group:{_id:"$branch_id",accts:{$sum:1},
   inactive:{$sum:{$cond:[{$in:["$account_status",["dormant","closed"]]},1,0]}},
   inactive_bal:{$sum:{$cond:[{$in:["$account_status",["dormant","closed"]]},"$balance_inr",0]}},
   total_bal:{$sum:"$balance_inr"}}},
 {$addFields:{inactive_share_pct:{$multiply:[{$divide:["$inactive_bal","$total_bal"]},100]}}},
 {$sort:{inactive_bal:-1}}]).toArray());
// P1 top accounts to work first
printjson(db.accounts.find({account_status:{$in:["dormant","closed"]}},{_id:0}).sort({balance_inr:-1}).limit(33).toArray());

// P2 Accounts: customer concentration / fragmentation (expect 683 customers, 123 RM candidates)
printjson(db.accounts.aggregate([
 {$group:{_id:"$customer_id",n:{$sum:1},branches:{$addToSet:"$branch_id"},bal:{$sum:"$balance_inr"}}},
 {$addFields:{nbr:{$size:"$branches"}}},
 {$match:{$or:[{bal:{$gte:583452.77}},{n:{$gte:3},nbr:{$gte:2}}]}},
 {$lookup:{from:"customers",localField:"_id",foreignField:"customer_id",as:"c"}},
 {$unwind:"$c"},{$project:{n:1,nbr:1,bal:1,name:"$c.full_name",kyc:"$c.kyc_status"}},
 {$sort:{bal:-1}}]).toArray());

// Branch: loan review backlog (expect 25 loans, 61,053,178.26 INR)
printjson(db.loans.aggregate([
 {$group:{_id:"$branch_id",loans:{$sum:1},
   review:{$sum:{$cond:[{$eq:["$loan_status","under_review"]},1,0]}},
   review_prin:{$sum:{$cond:[{$eq:["$loan_status","under_review"]},"$principal_inr",0]}}}},
 {$addFields:{review_pct:{$multiply:[{$divide:["$review","$loans"]},100]}}},
 {$sort:{review_prin:-1}}]).toArray());

// Tx1: channel failure rate (expect UPI 88/1946 = 4.52%)
printjson(db.transactions.aggregate([
 {$group:{_id:"$channel",n:{$sum:1},failed:{$sum:{$cond:[{$eq:["$status","failed"]},1,0]}}}},
 {$addFields:{fail_pct:{$multiply:[{$divide:["$failed","$n"]},100]}}},
 {$sort:{fail_pct:-1}}]).toArray());

// Tx2: daily ATM cash need per month (expect 656 successful withdrawals; July highest)
printjson(db.transactions.aggregate([
 {$match:{channel:"ATM",transaction_type:"withdrawal",status:"success"}},
 {$group:{_id:"$transaction_date",day_total:{$sum:"$amount_inr"}}},
 {$addFields:{month:{$month:{$dateFromString:{dateString:"$_id"}}}}},
 {$group:{_id:"$month",days:{$sum:1},avg_daily:{$avg:"$day_total"},peak:{$max:"$day_total"},totals:{$push:"$day_total"}}},
 {$sort:{_id:1}}]).toArray()); // compute P90 from totals (or use $percentile on MongoDB 7+)

// Cust1: KYC not verified by city (expect Delhi 15/89)
printjson(db.customers.aggregate([
 {$group:{_id:"$city",cust:{$sum:1},not_verified:{$sum:{$cond:[{$ne:["$kyc_status","verified"]},1,0]}},
   rejected:{$sum:{$cond:[{$eq:["$kyc_status","rejected"]},1,0]}}}},
 {$addFields:{nv_pct:{$multiply:[{$divide:["$not_verified","$cust"]},100]}}},
 {$sort:{nv_pct:-1}}]).toArray());

// Cust2: lifecycle by city (new <2y, established 2-6y, long-standing 6y+; expect 181/329/490)
printjson(db.customers.aggregate([
 {$addFields:{yrs:{$dateDiff:{startDate:{$dateFromString:{dateString:"$customer_since"}},endDate:SNAP,unit:"day"}}}},
 {$addFields:{stage:{$switch:{branches:[{case:{$lt:["$yrs",730.5]},then:"new"},{case:{$lt:["$yrs",2192]},then:"established"}],default:"long_standing"}}}},
 {$group:{_id:{city:"$city",stage:"$stage"},n:{$sum:1}}},{$sort:{"_id.city":1}}]).toArray());

// Group: branch priority inputs (join accounts -> branch for KYC and failures); rank-average done in analysis.py
printjson(db.accounts.aggregate([
 {$lookup:{from:"customers",localField:"customer_id",foreignField:"customer_id",as:"c"}},{$unwind:"$c"},
 {$group:{_id:"$branch_id",accts:{$sum:1},kyc_nv:{$sum:{$cond:[{$ne:["$c.kyc_status","verified"]},1,0]}}}}]).toArray());
printjson(db.transactions.aggregate([
 {$lookup:{from:"accounts",localField:"account_id",foreignField:"account_id",as:"a"}},{$unwind:"$a"},
 {$group:{_id:"$a.branch_id",n:{$sum:1},failed:{$sum:{$cond:[{$eq:["$status","failed"]},1,0]}}}}]).toArray());
