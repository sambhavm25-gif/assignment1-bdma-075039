import pandas as pd, json, numpy as np
from scipy.stats import chi2_contingency
U="/mnt/user-data/uploads/"
L=lambda f: pd.DataFrame(json.load(open(U+f+".json")))
A,B,C,Ln,T=[L(x) for x in ["accounts","branches","customers","loans","transactions"]]
SNAP=pd.Timestamp("2026-10-07")
R={}
# P1 dormant/closed money by branch
A["inactive"]=A.account_status.isin(["dormant","closed"])
g=A.groupby("branch_id").apply(lambda d: pd.Series(dict(accts=len(d),inactive=int(d.inactive.sum()),
  dormant_bal=d[d.account_status=="dormant"].balance_inr.sum(),closed_bal=d[d.account_status=="closed"].balance_inr.sum(),
  total_bal=d.balance_inr.sum())),include_groups=False).reset_index()
g["inactive_bal"]=g.dormant_bal+g.closed_bal; g["inactive_share_pct"]=g.inactive_bal/g.total_bal*100
g=g.merge(B[["branch_id","branch_name"]]).sort_values("inactive_bal",ascending=False)
R["p1_branch"]=g.round(1).to_dict("records")
ia=A[A.inactive].sort_values("balance_inr",ascending=False)
R["p1_tot"]=dict(n=len(ia),bal=ia.balance_inr.sum(),all_bal=A.balance_inr.sum(),dormant_n=int((ia.account_status=="dormant").sum()),closed_n=int((ia.account_status=="closed").sum()),
  closed_with_bal=int(((A.account_status=="closed")&(A.balance_inr>0)).sum()))
ia=ia.copy(); ia["cum"]=ia.balance_inr.cumsum()/ia.balance_inr.sum()
R["p1_top20_share"]=ia.head(20).balance_inr.sum()/ia.balance_inr.sum()
R["p1_top20"]=ia.head(10)[["account_id","branch_id","account_status","balance_inr"]].to_dict("records")
R["p1_n_for_50pct"]=int((ia.cum<0.5).sum()+1)
# P2 customer concentration
cu=A.groupby("customer_id").agg(n=("account_id","count"),br=("branch_id","nunique"),types=("account_type","nunique"),bal=("balance_inr","sum"),
   act_bal=("balance_inr",lambda s: s[A.loc[s.index,"account_status"]=="active"].sum())).reset_index()
R["p2_dist"]=cu.n.value_counts().sort_index().to_dict(); R["p2_cust_with_acct"]=len(cu)
R["p2_multi_branch"]=int((cu.br>1).sum()); 
cs=cu.sort_values("bal",ascending=False); tot=cu.bal.sum()
R["p2_top10pct_share"]=cs.head(int(len(cs)*.1)).bal.sum()/tot
R["p2_bal_q"]=cu.bal.quantile([.5,.9,.95]).round(0).to_dict()
cu["rm"]=(cu.bal>=cu.bal.quantile(.9))|((cu.n>=3)&(cu.br>=2))
R["p2_rm_n"]=int(cu.rm.sum()); R["p2_rm_bal_share"]=cu[cu.rm].bal.sum()/tot
R["p2_n3br2"]=int(((cu.n>=3)&(cu.br>=2)).sum()); R["p2_p90"]=float(cu.bal.quantile(.9))
cu=cu.merge(C[["customer_id","full_name","city","kyc_status"]])
R["p2_top10"]=cu.sort_values("bal",ascending=False).head(10)[["customer_id","full_name","n","br","bal","kyc_status"]].round(0).to_dict("records")
R["p2_rm_kyc"]=cu[cu.rm].kyc_status.value_counts().to_dict()
# Branch problem: review backlog
Ln["age"]=(SNAP-pd.to_datetime(Ln.start_date)).dt.days
lb=Ln.groupby("branch_id").apply(lambda d: pd.Series(dict(loans=len(d),review=int((d.loan_status=="under_review").sum()),
  review_prin=d[d.loan_status=="under_review"].principal_inr.sum(),avg_age=d[d.loan_status=="under_review"].age.mean())),include_groups=False).reset_index()
lb["review_pct"]=lb.review/lb.loans*100
lb=lb.merge(B[["branch_id","branch_name"]]).sort_values("review_prin",ascending=False)
R["bp_branch"]=lb.round(1).to_dict("records")
ct=pd.crosstab(Ln.branch_id,Ln.loan_status=="under_review"); R["bp_chi_p"]=chi2_contingency(ct)[1]
R["bp_tot"]=dict(n=int((Ln.loan_status=="under_review").sum()),prin=Ln[Ln.loan_status=="under_review"].principal_inr.sum(),
  oldest=int(Ln[Ln.loan_status=="under_review"].age.max()),median=float(Ln[Ln.loan_status=="under_review"].age.median()))
R["bp_type"]=Ln[Ln.loan_status=="under_review"].loan_type.value_counts().to_dict()
# Transactions
T["fail"]=T.status=="failed"; T["pend"]=T.status=="pending"; T["d"]=pd.to_datetime(T.transaction_date); T["m"]=T.d.dt.month
ch=T.groupby("channel").apply(lambda d: pd.Series(dict(n=len(d),failed=int(d.fail.sum()),pending=int(d.pend.sum()),failed_val=d[d.fail].amount_inr.sum())),include_groups=False).reset_index()
ch["fail_pct"]=ch.failed/ch.n*100; ch["pend_pct"]=ch.pending/ch.n*100; ch["unsucc_pct"]=(ch.failed+ch.pending)/ch.n*100
R["tx_channel"]=ch.sort_values("fail_pct",ascending=False).round(2).to_dict("records")
R["tx_chi_p_fail"]=chi2_contingency(pd.crosstab(T.channel,T.fail))[1]
R["tx_chi_p_unsucc"]=chi2_contingency(pd.crosstab(T.channel,T.status!="success"))[1]
R["tx_overall_fail"]=T.fail.mean()*100
R["atm_types"]=T[T.channel=="ATM"].transaction_type.value_counts().to_dict()
atm=T[(T.channel=="ATM")&(T.transaction_type=="withdrawal")&(T.status=="success")]
dm=atm.groupby(["m","transaction_date"]).amount_inr.sum().reset_index()
mm=dm.groupby("m").amount_inr.agg(days="count",avg_daily="mean",peak="max",total="sum",p90=lambda s:s.quantile(.9)).reset_index()
dim=pd.Series({m:pd.Period(f"2025-{m:02d}").days_in_month for m in range(1,13)})
mm["avg_cal_daily"]=mm.total/mm.m.map(dim)
R["atm_month"]=mm.round(0).to_dict("records")
R["atm_n"]=len(atm)
# Customers
C["nv"]=C.kyc_status!="verified"
k=C.groupby("city").apply(lambda d: pd.Series(dict(cust=len(d),pending=int((d.kyc_status=="pending").sum()),rejected=int((d.kyc_status=="rejected").sum()))),include_groups=False).reset_index()
k["nv"]=k.pending+k.rejected; k["nv_pct"]=k.nv/k.cust*100
R["kyc_city"]=k.sort_values("nv_pct",ascending=False).round(2).to_dict("records")
R["kyc_chi_p"]=chi2_contingency(pd.crosstab(C.city,C.nv))[1]; R["kyc_overall"]=C.nv.mean()*100
C["ten"]=(SNAP-pd.to_datetime(C.customer_since)).dt.days/365.25
R["ten_q"]=C.ten.quantile([0,.25,.5,.75,1]).round(2).to_dict()
C["life"]=pd.cut(C.ten,[-1,2,6,100],labels=["New (<2y)","Established (2-6y)","Long-standing (6y+)"])
lc=pd.crosstab(C.city,C.life); lc["tot"]=lc.sum(axis=1)
for c in ["New (<2y)","Established (2-6y)","Long-standing (6y+)"]: lc[c+" %"]=lc[c]/lc.tot*100
R["life_city"]=lc.reset_index().round(1).to_dict("records")
R["life_overall"]=C.life.value_counts().to_dict(); R["life_chi_p"]=chi2_contingency(pd.crosstab(C.city,C.life))[1]
R["new_nv"]=pd.crosstab(C.life,C.nv).to_dict()
# Group: branch priority index
Ab=A.merge(C[["customer_id","kyc_status"]],on="customer_id")
kb=Ab.groupby("branch_id").apply(lambda d: (d.kyc_status!="verified").mean()*100,include_groups=False).rename("kyc_nv_pct")
Tb=T.merge(A[["account_id","branch_id"]],on="account_id")
tb=Tb.groupby("branch_id").apply(lambda d: d.fail.mean()*100,include_groups=False).rename("fail_pct")
tbv=Tb.groupby("branch_id").apply(lambda d: d[d.fail].amount_inr.sum(),include_groups=False).rename("failed_val")
bpi=g.set_index("branch_id")[["branch_name","inactive_bal","inactive_share_pct"]].join(lb.set_index("branch_id")[["review","review_prin","review_pct"]]).join(kb).join(tb).join(tbv)
for c in ["inactive_bal","review_prin","kyc_nv_pct","fail_pct"]:
    bpi[c+"_r"]=bpi[c].rank(ascending=False)
bpi["score"]=bpi[["inactive_bal_r","review_prin_r","kyc_nv_pct_r","fail_pct_r"]].mean(axis=1)
bpi=bpi.sort_values("score").reset_index()
R["bpi"]=bpi.round(2).to_dict("records")
R["bpi_chi"]={"fail":chi2_contingency(pd.crosstab(Tb.branch_id,Tb.fail))[1],"kyc":chi2_contingency(pd.crosstab(Ab.branch_id,Ab.kyc_status!="verified"))[1],
  "inactive":chi2_contingency(pd.crosstab(A.branch_id,A.inactive))[1]}
# validation extras
R["dq"]=dict(minors=int((pd.to_datetime(C.date_of_birth)>SNAP-pd.DateOffset(years=18)).sum()),
 acct_before_cust=int((pd.to_datetime(Ab.opened_date)<pd.to_datetime(Ab.merge(C[["customer_id","customer_since"]],on="customer_id").customer_since)).sum()),
 cust_no_acct=int((~C.customer_id.isin(A.customer_id)).sum()),
 txn_on_inactive=int(T.merge(A[["account_id","account_status"]],on="account_id").account_status.isin(["dormant","closed"]).sum()),
 txn_before_open=int((T.merge(A[["account_id","opened_date"]],on="account_id").pipe(lambda d: pd.to_datetime(d.transaction_date)<pd.to_datetime(d.opened_date))).sum()))
json.dump(R,open("results.json","w"),default=lambda o: float(o) if isinstance(o,(np.floating,np.integer)) else str(o),indent=0)
print(json.dumps(R,default=lambda o: float(o) if isinstance(o,(np.floating,np.integer)) else str(o))[:9000])
