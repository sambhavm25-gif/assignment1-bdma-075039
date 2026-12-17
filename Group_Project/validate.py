from pathlib import Path
import json,datetime,collections
p=Path(__file__).resolve().parent
def save(f,x):
 (p/f).parent.mkdir(exist_ok=True,parents=True)
 (p/f).write_text(json.dumps(x,indent=2),encoding='utf8')
names=['Accounts','Customers','Branches','Loans','Transactions']
keys=['account_id','customer_id','branch_id','loan_id','transaction_id']
D={};log=[]
for n,key in zip(names,keys):
 rows=json.loads((p/f'data/raw/{n}.json').read_text())
 out={}
 for i,r in enumerate(rows,1):
  k=r[key]
  def issue(reason):log.append([n,i,k,reason])
  if k in out:
   assert r==out[k];issue('exact duplicate removed');continue
  if n=='Transactions' and r['amount_inr']<0:issue('negative value removed');continue
  if n=='Transactions' and r['transaction_date']=='31/13/2025':issue('invalid date removed');continue
  if n=='Customers' and r['city']=='New Delhi':r['city']='Delhi';issue('city standardised')
  if n=='Accounts' and type(r['balance_inr'])==str:r['balance_inr']=float(r['balance_inr']);issue('numeric text converted')
  assert set(r)==set(rows[0]) and all(x!=None and str(x).strip() for x in r.values())
  for f,x in r.items():
   if f.endswith('_date') or f=='customer_since':
    assert datetime.date.fromisoformat(x).isoformat()==x and x<='2026-12-13'
    if n=='Transactions':assert x.startswith('2025-')
   elif f.endswith('_inr') or f in ['opened_year','interest_rate_pct']:assert type(x) in (float,int) and 0<x and x==round(x,2)
   else:assert type(x)==str
  out[k]=r
 D[n]=out;save('data/clean/'+n+'.json',list(out.values()))
A,C,B,L,T=[D[n] for n in names]
assert list(map(len,D.values()))==[1200,1000,10,300,9998]
for records,field,allowed in [(A,'account_status','active dormant closed'),(A,'account_type','current savings'),(T,'status','failed success pending'),(T,'channel','UPI branch ATM internet_banking mobile_app'),(T,'transaction_type','transfer deposit withdrawal'),(C,'kyc_status','verified pending rejected'),(L,'loan_type','personal education home vehicle'),(L,'loan_status','closed active under_review')]:
 assert {r[field] for r in records.values()}==set(allowed.split())
for r in [*A.values(),*L.values()]:assert r['branch_id'] in B and r['customer_id'] in C
assert all(t['account_id'] in A for t in T.values())
def valid(t):
 a=A[t['account_id']]
 return t['transaction_date']>=max(a['opened_date'],C[a['customer_id']]['customer_since'])
audit=dict(changes=log,orphans=0,missingRetainedFields=0,duplicateKeysAfter=0,accountsBeforeCustomer=sum(a['opened_date']<C[a['customer_id']]['customer_since'] for a in A.values()),loansBeforeCustomer=sum(l['start_date']<C[l['customer_id']]['customer_since'] for l in L.values()),invalidTransactionChronology=sum(not valid(t) for t in T.values()),eligibleFailures=sum(valid(t) and t['status']=='failed' for t in T.values()))
save('audit.json',audit)
print(audit)
R=json.loads((p/'mongo.json').read_text())
def cents(x):return round(100*x)
def group(rows,key):
 d=collections.defaultdict(list)
 for x in rows:d[x[key]].append(x)
 return d
signals=collections.defaultdict(set)
for a in A.values():
 s=signals[a['branch_id'],a['customer_id']]
 if a['account_status']!='active':s.add('balance')
 if C[a['customer_id']]['kyc_status']!='verified':s.add('KYC')
for l in L.values():
 if l['loan_status']=='under_review':signals[l['branch_id'],l['customer_id']].add('review')
for t in T.values():
 a=A[t['account_id']]
 if valid(t) and t['status']=='failed':signals[a['branch_id'],a['customer_id']].add('failure')
assert {k:v for k,v in signals.items() if len(v)>=2}=={(r['_id']['branch'],r['_id']['customer']):set(r['signals']) for r in R['pairs']}
for r in R['G1']:assert r['cases']==sum(b==r['_id'] and len(v)>=2 for (b,c),v in signals.items())
for key,field,status in [('A1','branch_id',False),('A2','customer_id',True)]:
 groups=group([a for a in A.values() if (a['account_status']=='active')==status],field)
 assert len(groups)==len(R[key])
 for r in R[key]:
  b=groups[r['_id']]
  assert len(b)==r['accounts'] and sum(cents(x['balance_inr']) for x in b)==cents(r['INR'])
  if status:assert len(set(x['branch_id'] for x in b))==r['branches']
for r in R['L1']:
 b=[x for x in L.values() if x['branch_id']==r['_id']]
 assert len(b)==r['loans'] and sum(x['loan_status']=='under_review' for x in b)==r['reviews']
for r in R['L2']:
 b=[x for x in L.values() if x['start_date'][:4]==r['_id']]
 assert len(b)==r['loans'] and sum(x['loan_status']=='closed' for x in b)==r['closed']
for r in R['C1']:
 b=[x for x in C.values() if x['city']==r['_id']]
 assert len(b)==r['customers'] and sum(x['kyc_status']!='verified' for x in b)==r['cases']
for r in R['C2']:
 b=[x['customer_since'] for x in C.values() if x['city']==r['_id']]
 assert (len(b),sum(d>'2025-12-13' for d in b),sum(d<='2021-12-13' for d in b))==(r['new']+r['long']+r['established'],r['new'],r['long'])
for r in R['T1']:
 b=[x for x in T.values() if x['channel']==r['_id']]
 assert len(b)==r['attempts'] and sum(x['status']=='failed' for x in b)==r['failed']
import calendar
for r in R['T2']:
 b=[x for x in T.values() if x['transaction_date'][:7]==r['_id'] and (x['status'],x['channel'],x['transaction_type'])==('success','ATM','withdrawal')]
 assert len(b)==r['withdrawals'] and sum(cents(x['amount_inr']) for x in b)==r['paise'] and calendar.monthrange(2025,int(r['_id'][5:]))[1]==r['days']
assert len(R['B1'])==len(set(x['branch_id'] for x in A.values()))==10
for r in R['B1']:
 assert r['active']==sum(x['account_status']=='active' and x['branch_id']==r['_id'] for x in A.values())
print('PASS: all ten analyses agree with the independent row scans.')
