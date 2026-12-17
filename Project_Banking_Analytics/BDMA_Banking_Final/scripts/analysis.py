"""Reference results. Run from the folder holding the 5 JSON files: python3 analysis.py"""
import json, pandas as pd
from pathlib import Path
ROOT=Path(__file__).parent.parent; D=ROOT/"data/raw"
L=lambda f: pd.DataFrame(json.load(open(D/f"{f}.json")))
A,B,C,Ln,T=map(L,["accounts","branches","customers","loans","transactions"])
AS_OF=pd.Timestamp("2026-12-13")
name=B.set_index("branch_id").branch_name
R={}
ina=A[A.account_status!="active"]
R["a1"]={name[k]:round(v,2) for k,v in ina.groupby("branch_id").balance_inr.sum().items()}
act=A[A.account_status=="active"].groupby("customer_id").agg(bal=("balance_inr","sum"),n=("account_id","size"),br=("branch_id","nunique"))
R["a2"]={k:round(v,2) for k,v in act.bal.nlargest(10).items()}
rm=act[(act.bal>=act.bal.quantile(.9))|((act.n>=3)&(act.br>=2))]
R["a_rm"]=dict(candidates=len(rm),customers=len(act),balance_share_pct=round(rm.bal.sum()/act.bal.sum()*100,2))
# branches vertical: servicing load
Tb=T.merge(A[["account_id","branch_id"]])
R["b1"]={name[k]:dict(accounts=int((A.branch_id==k).sum()),txns=int(v)) for k,v in Tb.groupby("branch_id").size().items()}
rev=Ln[Ln.loan_status=="under_review"]
R["l1"]={name[k]:dict(loans=int(len(d)),principal=round(d.principal_inr.sum(),2)) for k,d in rev.groupby("branch_id")}
R["l2"]={y:round((d.loan_status=="closed").mean()*100,2) for y,d in Ln.groupby(Ln.start_date.str[:4])}
R["c1"]={k:int(v) for k,v in C[C.kyc_status!="verified"].groupby("city").size().items()}
new=C[(AS_OF-pd.to_datetime(C.customer_since)).dt.days<365]
R["c2"]={k:int(v) for k,v in new.groupby("city").size().items()}
R["t1"]={k:round(v*100,2) for k,v in T.status.eq("failed").groupby(T.channel).mean().items()}
atm=T[(T.channel=="ATM")&(T.transaction_type=="withdrawal")&(T.status=="success")]
R["t2"]={m:round(v/pd.Period(m).days_in_month,2) for m,v in atm.groupby(atm.transaction_date.str[:7]).amount_inr.sum().items()}
# group: mean rank of four risks
Ab=A.merge(C[["customer_id","kyc_status"]])
g=pd.DataFrame(dict(inactive=ina.groupby("branch_id").balance_inr.sum(),review=rev.groupby("branch_id").principal_inr.sum(),
  kyc=Ab.kyc_status.ne("verified").groupby(Ab.branch_id).mean(),fail=Tb.status.eq("failed").groupby(Tb.branch_id).mean())).fillna(0)
score=g.rank(ascending=False).mean(axis=1).sort_values(kind="stable")
R["g1"]={name[k]:float(v) for k,v in score.items()}
json.dump(R,open(ROOT/"results/results.json","w"),indent=1)
if __name__=="__main__": print(json.dumps(R,indent=1))
