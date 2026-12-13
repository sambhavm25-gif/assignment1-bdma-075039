"""Supplementary Python checks (not MongoDB): chi-square test for branch dormancy, CSV exports and charts."""
import json, csv, pandas as pd, matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy.stats import chi2_contingency
o=json.load(open("../output/all_results.json"))
df=pd.DataFrame(json.load(open("../dataset/accounts_original.json")))
p=chi2_contingency(pd.crosstab(df.branch_id, df.account_status=="dormant"))[1]
open("../output/dormancy_chi_square.txt","w").write(f"Chi-square test of independence, branch vs dormant (yes/no), 10 branches x 2: p = {p:.2f}\n")
print("p",round(p,2))
for k,v in o.items():
    if isinstance(v,list) and v and isinstance(v[0],dict):
        with open(f"../output/{k}.csv","w",newline="") as f:
            w=csv.DictWriter(f,fieldnames=list(v[0].keys())); w.writeheader(); w.writerows(v)
def bar(rows,x,y,title,ylabel,fn,color):
    fig,ax=plt.subplots(figsize=(7,4)); ax.bar([r[x] for r in rows],[r[y]/1e5 for r in rows],color=color)
    ax.set_title(title); ax.set_ylabel(ylabel); ax.set_xlabel("Branch"); plt.xticks(rotation=45); plt.tight_layout(); plt.savefig(f"../output/{fn}",dpi=130); plt.close()
bar(o["P1A_dormant_by_branch"],"branch","dormant_balance_inr","Dormant balance by branch","Rs lakh","P1A_dormant_balance_by_branch.png","#3b6ea5")
bar(o["P1B_closed_with_balance_by_branch"],"branch","stranded_balance_inr","Closed accounts still holding money, by branch","Rs lakh","P1B_closed_balance_by_branch.png","#b5533c")
seg=o["P2C_segments_by_active_accounts"]
fig,ax=plt.subplots(figsize=(6,4)); ax.bar([r["segment"] for r in seg],[r["avg_balance_per_customer_inr"]/1e5 for r in seg],color="#4a8f6a")
ax.set_title("Average balance per active customer"); ax.set_ylabel("Rs lakh"); plt.tight_layout(); plt.savefig("../output/P2C_avg_balance_by_segment.png",dpi=130); plt.close()
