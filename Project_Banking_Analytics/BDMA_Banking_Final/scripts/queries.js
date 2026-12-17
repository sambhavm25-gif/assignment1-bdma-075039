// Reconciles every MongoDB view with results.json. Run after atlas_setup.js and analysis.py.
db = db.getSiblingDB("banking_analytics");
const R = JSON.parse(require("fs").readFileSync("results/results.json","utf8"));
let bad = 0;
function check(label, got, want) {
  const keys = Object.keys(want);
  const ok = keys.length===Object.keys(got).length && keys.every(k=>Math.abs(got[k]-want[k])<0.011);
  print((ok?"PASS ":"FAIL ")+label); if(!ok) bad++;
}
const map=(v,k,f)=>Object.fromEntries(db.getCollection(v).find().toArray().map(d=>[d[k],f(d)]));
const pick=(o,f)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v[f]]));
check("A1",map("v_a1_inactive","branch_name",d=>d.balance_inr),R.a1);
check("A2",map("v_a2_top_holders","_id",d=>d.bal),R.a2);
check("A2 RM count",{n:db.v_a_rm_candidates.countDocuments()},{n:R.a_rm.candidates});
for (const f of ["accounts","txns"]) check("B1 "+f,map("v_b1_branch_load","branch_name",d=>d[f]),pick(R.b1,f));
for (const f of ["loans","principal"]) check("L1 "+f,map("v_l1_review","branch_name",d=>d[f]),pick(R.l1,f));
check("L2",map("v_l2_closure","_id",d=>d.closed_pct),R.l2);
check("C1",map("v_c1_kyc","_id",d=>d.customers),R.c1);
check("C2",map("v_c2_new","_id",d=>d.customers),R.c2);
check("T1",map("v_t1_failure","_id",d=>d.fail_pct),R.t1);
check("T2",map("v_t2_atm","_id",d=>d.per_day),R.t2);
check("G1",map("branch_priority_ranked","branch_name",d=>d.score),R.g1);
print(bad+" mismatches");
