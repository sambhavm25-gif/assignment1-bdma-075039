"""Data quality and significance checks. Run: python3 scripts/validate.py"""
import json,pandas as pd
from pathlib import Path
from scipy.stats import chi2_contingency
R=Path(__file__).parent.parent
A,B,C,Ln,T=[pd.DataFrame(json.load(open(R/f"data/raw/{n}.json"))) for n in ["accounts","branches","customers","loans","transactions"]]
m=A.merge(C[["customer_id","customer_since"]]); l=Ln.merge(C[["customer_id","customer_since"]]); t=T.merge(A[["account_id","opened_date","account_status"]])
age=lambda d:(pd.to_datetime(d)-pd.to_datetime(C.date_of_birth)).dt.days
out={"orphans":int((~A.customer_id.isin(C.customer_id)).sum()+(~A.branch_id.isin(B.branch_id)).sum()+(~T.account_id.isin(A.account_id)).sum()+(~Ln.customer_id.isin(C.customer_id)).sum()+(~Ln.branch_id.isin(B.branch_id)).sum()),
"accounts_before_customer_since":int((m.opened_date<m.customer_since).sum()),"loans_before_customer_since":int((l.start_date<l.customer_since).sum()),
"transactions_before_account_open":int((t.transaction_date.str[:10]<t.opened_date).sum()),"transactions_on_inactive_accounts":int((t.account_status!="active").sum()),
"under_18_at_report_date":int((pd.to_datetime(C.date_of_birth)>pd.Timestamp("2008-12-13")).sum()),"under_18_when_onboarded":int((age(C.customer_since)<6575).sum()),
"customers_without_account":int((~C.customer_id.isin(A.customer_id)).sum()),"closed_accounts_with_balance":int(((A.account_status=="closed")&(A.balance_inr>0)).sum()),
"missing_phone":int((C.phone.isna()|(C.phone=="")).sum()),
"T1_chi_square_p":round(float(chi2_contingency(pd.crosstab(T.channel,T.status=="failed"))[1]),3),
"C1_chi_square_p":round(float(chi2_contingency(pd.crosstab(C.city,C.kyc_status!="verified"))[1]),3),
"totals":{"balance_inr":round(float(A.balance_inr.sum()),2),"loans_under_review":int((Ln.loan_status=="under_review").sum()),"failed_txns":int((T.status=="failed").sum()),"kyc_not_verified":int((C.kyc_status!="verified").sum())}}
json.dump(out,open(R/"results/quality_checks.json","w"),indent=1); print(json.dumps(out,indent=1))
