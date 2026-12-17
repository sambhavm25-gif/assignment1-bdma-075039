// mongosh "$MONGO_URI" --file atlas_setup.js   Creates one view per chart in banking_analytics.
db = db.getSiblingDB("banking_analytics");
const AS_OF = new Date("2026-12-13");
function view(n, on, p) { db.getCollection(n).drop(); db.createView(n, on, p); }
const branch = [{$lookup:{from:"branches",localField:"_id",foreignField:"branch_id",as:"b"}},
  {$set:{branch_name:{$first:"$b.branch_name"}}},{$unset:"b"}];
const count = c => ({$sum:{$cond:[c,1,0]}});

view("v_a1_inactive","accounts",[{$match:{account_status:{$ne:"active"}}},
  {$group:{_id:"$branch_id",balance_inr:{$sum:"$balance_inr"},accounts:{$sum:1}}},...branch]);
const holders=[{$match:{account_status:"active"}},
  {$group:{_id:"$customer_id",bal:{$sum:"$balance_inr"},n:{$sum:1},br:{$addToSet:"$branch_id"}}},{$set:{br:{$size:"$br"}}}];
view("v_a2_top_holders","accounts",[...holders,{$sort:{bal:-1}},{$limit:10}]);
const x=db.accounts.aggregate(holders).toArray().map(d=>d.bal).sort((a,b)=>a-b);
const h=(x.length-1)*0.9, lo=Math.floor(h), p90=x[lo]+(h-lo)*(x[Math.ceil(h)]-x[lo]);
view("v_a_rm_candidates","accounts",[...holders,{$match:{$or:[{bal:{$gte:p90}},{n:{$gte:3},br:{$gte:2}}]}}]);
view("v_b1_branch_load","accounts",[
  {$lookup:{from:"transactions",localField:"account_id",foreignField:"account_id",as:"t"}},
  {$group:{_id:"$branch_id",accounts:{$sum:1},txns:{$sum:{$size:"$t"}}}},...branch]);
view("v_l1_review","loans",[{$match:{loan_status:"under_review"}},
  {$group:{_id:"$branch_id",loans:{$sum:1},principal:{$sum:"$principal_inr"}}},...branch]);
view("v_l2_closure","loans",[{$group:{_id:{$substrCP:["$start_date",0,4]},n:{$sum:1},closed:count({$eq:["$loan_status","closed"]})}},
  {$set:{closed_pct:{$multiply:[{$divide:["$closed","$n"]},100]}}}]);
view("v_c1_kyc","customers",[{$match:{kyc_status:{$ne:"verified"}}},{$group:{_id:"$city",customers:{$sum:1}}}]);
view("v_c2_new","customers",[{$match:{$expr:{$lt:[{$dateDiff:{startDate:{$toDate:"$customer_since"},endDate:AS_OF,unit:"day"}},365]}}},
  {$group:{_id:"$city",customers:{$sum:1}}}]);
view("v_t1_failure","transactions",[{$group:{_id:"$channel",n:{$sum:1},failed:count({$eq:["$status","failed"]})}},
  {$set:{fail_pct:{$multiply:[{$divide:["$failed","$n"]},100]}}}]);
view("v_t2_atm","transactions",[{$match:{channel:"ATM",transaction_type:"withdrawal",status:"success"}},
  {$group:{_id:{$substrCP:["$transaction_date",0,7]},total:{$sum:"$amount_inr"}}},
  {$set:{start:{$toDate:{$concat:["$_id","-01"]}}}},
  {$set:{end:{$dateAdd:{startDate:"$start",unit:"month",amount:1}}}},
  {$set:{per_day:{$divide:["$total",{$dateDiff:{startDate:"$start",endDate:"$end",unit:"day"}}]}}}]);

// Group ranking: average rank of four risks (1 = worst, ties averaged)
const g={}; db.branches.find().forEach(b=>g[b.branch_id]={branch_name:b.branch_name,inactive:0,review:0});
db.v_a1_inactive.find().forEach(d=>g[d._id].inactive=d.balance_inr);
db.v_l1_review.find().forEach(d=>g[d._id].review=d.principal);
db.accounts.aggregate([{$lookup:{from:"customers",localField:"customer_id",foreignField:"customer_id",as:"c"}},
  {$group:{_id:"$branch_id",n:{$sum:1},nv:count({$ne:[{$first:"$c.kyc_status"},"verified"]})}}]).forEach(d=>g[d._id].kyc=d.nv/d.n);
db.transactions.aggregate([{$lookup:{from:"accounts",localField:"account_id",foreignField:"account_id",as:"a"}},
  {$group:{_id:{$first:"$a.branch_id"},n:{$sum:1},f:count({$eq:["$status","failed"]})}}]).forEach(d=>g[d._id].fail=d.f/d.n);
const rows=Object.values(g);
for (const k of ["inactive","review","kyc","fail"]) rows.forEach(r=>{
  const above=rows.filter(o=>o[k]>r[k]).length, tie=rows.filter(o=>o[k]===r[k]).length;
  r.score=(r.score||0)+(above+(tie+1)/2)/4; });
db.branch_priority_ranked.drop(); db.branch_priority_ranked.insertMany(rows);
// branch.city does not match branch_name: keep original, add city_clean
Object.entries({BR001:"Delhi",BR002:"Delhi",BR003:"Delhi",BR004:"Noida",BR005:"Gurugram",BR006:"Jaipur",BR007:"Mumbai",BR008:"Pune",BR009:"Bengaluru",BR010:"Chennai"})
  .forEach(([id,c])=>db.branches.updateOne({branch_id:id},{$set:{city_clean:c}}));
print("views created");
