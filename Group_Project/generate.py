"""
Generate a reproducible synthetic retail-banking dataset.
Run: python generate.py
Output: data/raw/*.json
"""
import json, random
from pathlib import Path
from datetime import date, timedelta

random.seed(42)
ROOT = Path(__file__).resolve().parent
OUT = ROOT / "data" / "raw"
OUT.mkdir(parents=True, exist_ok=True)

first = ["Aarav","Vivaan","Aditya","Vihaan","Arjun","Reyansh","Ishaan","Kabir","Ananya","Diya","Aadhya","Saanvi","Myra","Ira","Riya","Meera","Kavya","Sara","Nisha","Priya"]
last = ["Sharma","Verma","Gupta","Singh","Mehta","Agarwal","Rao","Kapoor","Malhotra","Jain","Das","Khan","Iyer","Nair","Bansal"]
cities = ["Delhi","Noida","Gurugram","Jaipur","Lucknow","Mumbai","Pune","Bengaluru","Chennai","Hyderabad"]
branch_names = ["Connaught Place","Karol Bagh","Dwarka","Noida Sector 18","Gurugram Cyber City","Jaipur Central","Mumbai Fort","Pune Camp","Bengaluru MG Road","Chennai T Nagar"]
branches = []
for i, (name, city) in enumerate(zip(branch_names, cities), 1):
    branches.append({"branch_id":f"BR{i:03d}","branch_name":name,"city":city,"ifsc":f"RBIN000{i:04d}","opened_year":random.randint(1985,2018)})
customers=[]
for i in range(1,1001):
    city=random.choice(cities)
    customers.append({
        "customer_id":f"C{i:05d}",
        "full_name":f"{random.choice(first)} {random.choice(last)}",
        "email":f"customer{i}@example.com",
        "phone":f"9{random.randint(100000000,999999999)}",
        "city":city,
        "date_of_birth":(date(1960,1,1)+timedelta(days=random.randint(0,18000))).isoformat(),
        "customer_since":(date(2015,1,1)+timedelta(days=random.randint(0,4300))).isoformat(),
        "kyc_status":random.choices(["verified","pending","rejected"],[0.88,0.09,0.03])[0]
    })
accounts=[]
for i in range(1,1201):
    cust=random.choice(customers)
    accounts.append({
        "account_id":f"A{i:06d}",
        "customer_id":cust["customer_id"],
        "branch_id":random.choice(branches)["branch_id"],
        "account_type":random.choices(["savings","current"],[0.8,0.2])[0],
        "account_status":random.choices(["active","dormant","closed"],[0.9,0.07,0.03])[0],
        "opened_date":(date(2016,1,1)+timedelta(days=random.randint(0,3900))).isoformat(),
        "balance_inr":round(random.uniform(500,350000),2)
    })
transactions=[]
for i in range(1,10001):
    acc=random.choice(accounts)
    tdate=date(2025,1,1)+timedelta(days=random.randint(0,364))
    typ=random.choices(["deposit","withdrawal","transfer"],[0.35,0.35,0.30])[0]
    transactions.append({
        "transaction_id":f"T{i:07d}",
        "account_id":acc["account_id"],
        "transaction_date":tdate.isoformat(),
        "transaction_type":typ,
        "amount_inr":round(random.uniform(100,75000),2),
        "channel":random.choice(["ATM","mobile_app","internet_banking","branch","UPI"]),
        "status":random.choices(["success","failed","pending"],[0.94,0.04,0.02])[0]
    })
loans=[]
for i in range(1,301):
    cust=random.choice(customers)
    loans.append({
        "loan_id":f"L{i:05d}",
        "customer_id":cust["customer_id"],
        "branch_id":random.choice(branches)["branch_id"],
        "loan_type":random.choice(["home","personal","vehicle","education"]),
        "principal_inr":round(random.uniform(50000,5000000),2),
        "interest_rate_pct":round(random.uniform(7.5,16.5),2),
        "loan_status":random.choices(["active","closed","under_review"],[0.72,0.20,0.08])[0],
        "start_date":(date(2020,1,1)+timedelta(days=random.randint(0,2100))).isoformat()
    })

# Deliberate quality issues in raw data for cleaning demonstration:
customers[4]["phone"] = None
customers[9]["city"] = "New Delhi"  # category variant
transactions[19]["amount_inr"] = -500  # invalid amount
transactions[29]["transaction_date"] = "31/13/2025"  # invalid date
transactions.append(dict(transactions[0]))  # duplicate transaction ID
accounts[14]["balance_inr"] = "12500.50"  # inconsistent numeric type

collections={"branches":branches,"customers":customers,"accounts":accounts,"transactions":transactions,"loans":loans}
fields={'Accounts': ['account_id', 'customer_id', 'branch_id', 'balance_inr', 'account_status', 'account_type', 'opened_date'], 'Branches': ['branch_id', 'branch_name', 'city'], 'Customers': ['customer_id', 'city', 'customer_since', 'kyc_status'], 'Loans': ['loan_id', 'customer_id', 'branch_id', 'loan_type', 'start_date', 'loan_status'], 'Transactions': ['transaction_id', 'account_id', 'transaction_date', 'transaction_type', 'channel', 'status', 'amount_inr']}
for name, keys in fields.items():
    selected = [{key: row[key] for key in keys} for row in collections[name.lower()]]
    (OUT/(name+'.json')).write_text(json.dumps(selected,indent=2),encoding='utf8')
    print(name,len(selected))
