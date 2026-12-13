# BDMA Project: Banking Analytics Decision Dashboard

**Dataset:** `banking_analytics` (5 JSON collections: customers 1,000; accounts 1,200; branches 10; loans 300; transactions 9,998, calendar 2025). Synthetic, as supplied for the course; source and licence to be confirmed by the team. Snapshot date used for ages: 2026-10-07 (latest date in the snapshot tables).
**AI disclosure:** Claude was used to draft the analysis script, queries, dashboard and this README. Check every number before the viva.

## Problem map (ID, owner, stakeholder, metric, query, chart, inference)
| ID | Owner | Stakeholder | Metric | Dashboard tab | Answer |
|---|---|---|---|---|---|
| P1 Dormant/closed money | Accounts student | Head of Ops | inactive balance by branch/account | 1 | 110 accounts, ₹197.0 L (9.5%); all 34 closed accounts still hold ₹65.8 L; start at Jaipur Central and Dwarka |
| P2 Concentration | Accounts student | Head of Retail | balance and accounts per customer | 2 | 123 RM candidates hold 35.8% of balances |
| B1 Loan review backlog (chosen branch problem) | Branch student | Head of Credit | principal under review by branch | 3 | 25 loans, ₹610.5 L; Pune Camp first |
| T1 Channel reliability | Transactions student | Head of Digital | failed ÷ total | 4 | UPI 4.52% (not significant, p=0.064) |
| T2 ATM cash | Transactions student | Cash Mgmt | P90 daily ATM withdrawals | 5 | July, about ₹2.04 L/day |
| C1 KYC | Customers student | CCO | % and count not verified by city | 6 | Delhi 16.9%, Hyderabad 17 people |
| C2 Lifecycle | Customers student | Head of Retail | tenure mix by city | 7 | Onboarding RMs in Hyderabad, Gurugram, Bengaluru |
| G1 Branch priority (whole group) | All | COO | mean rank of 4 risks | 8 | Jaipur Central, then Chennai T Nagar |

Rename the owner column with your teammates' names. The unchosen branch problem (loan closure by origination year) is not analysed.

## Data quality log (all 5 files)
| Check | Result | Action |
|---|---|---|
| Duplicate keys / full duplicates | 0 in every file | none |
| Orphans (account→customer/branch, loan→customer/branch, txn→account) | 0 | none |
| Allowed values | statuses, channels, types all in expected sets (account: active 1,090, dormant 76, closed 34) | none |
| Ranges | no negative balances or amounts; interest 7.51–16.49% | none |
| Missing | 1 phone (C00005, KYC rejected) | kept, not used |
| Reconciliation | 1,090+76+34 = 1,200 accounts; inactive balance ₹19,703,516.15 of ₹206,956,502.58 | matches |
| Branch labels | `city` does not match `branch_name` (Karol Bagh is listed in Noida) | analysis uses `branch_id` and name, city of branch not used |
| Customer vs account dates | 566 accounts opened before their customer's `customer_since`; 1,150 transactions before the account's `opened_date` | retained, flagged; not used in any metric |
| Customers | 317 have no account; 9 are under 18 at the snapshot | kept; 683 used for P2 |
| Activity on inactive accounts | 935 transactions on accounts now dormant or closed | retained; limits P1 |

## Run
1. `mongoimport` each JSON file into db `banking_analytics` (collections `customers, accounts, branches, loans, transactions`).
2. `mongosh "$MONGO_URI" --file queries.js` (keep the URI in `.env`, never in git).
3. `python3 analysis.py` (needs pandas, scipy) regenerates `results.json`; build the Atlas Charts from the query outputs, and compare to the HTML dashboard.
The MongoDB queries were written but not executed here; reconcile their output to `results.json` before submitting.

## Limits that apply to the whole project
Differences between branches (inactive share, KYC, failures), channels and cities are mostly within random variation (chi-square p from 0.06 to 0.98); only the loan backlog by branch differs (p=0.024, small counts). Recommendations order the work; they do not prove a branch or channel is at fault. No causal claims are made.
