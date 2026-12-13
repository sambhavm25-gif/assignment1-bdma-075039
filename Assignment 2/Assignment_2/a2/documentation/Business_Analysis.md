# Business Analysis – Banking Account Analytics

## 1. Introduction

This analysis uses MongoDB aggregation pipelines on a snapshot of 1,200 bank accounts (683 customers, 10 branches). Two business problems are investigated:

1. Dormant and closed-account money
2. Customer concentration and fragmentation

All figures come from `queries/03_…` and `queries/04_…` on the cleaned collection `Account_clean`, and are listed in `output/`.

---

## 2. Business Problem 1 – Dormant and Closed-Account Money

### 2.1 Problem statement
Idle money is a cost to the bank and a service risk to customers. Operations needs to know where dormant balances sit and whether closed accounts still hold funds, so it can decide where to start.

### 2.2 Stakeholder
Head of Branch Operations.

### 2.3 Business decision
Which branches and accounts to work first for (a) dormant-account reactivation and (b) clean-up of closed accounts that still show a balance.

### 2.4 Population, metrics and fields
All 1,200 accounts at one snapshot. Metrics: dormant accounts, dormant rate and dormant balance by branch; closed accounts with balance > 0 and the rupees involved. Fields: `branch_id`, `account_status`, `balance_inr`.

### 2.5 Method
`$group` by branch with conditional `$sum` (numerator = dormant accounts, denominator = all accounts in the branch), then `$match` on a minimum-volume floor of 100 accounts (all ten branches pass; the smallest has 104), then `$project` and `$sort` by rupees. P1B filters closed accounts with `balance_inr > 0` before grouping. P1C groups by status to reconcile with the validation total.

### 2.6 Analysis and findings

**A. Dormant accounts by branch**

| Branch | Accounts | Dormant | Dormant rate | Dormant balance (₹) |
|---|---:|---:|---:|---:|
| BR002 | 123 | 10 | 8.13% | 1,850,444.12 |
| BR006 | 128 | 10 | 7.81% | 1,801,975.12 |
| BR010 | 116 | 9 | 7.76% | 1,756,747.23 |
| BR003 | 135 | 10 | 7.41% | 1,658,689.12 |
| BR005 | 119 | 8 | 6.72% | 1,468,970.25 |
| BR007 | 134 | 9 | 6.72% | 1,215,015.73 |
| BR004 | 116 | 5 | 4.31% | 1,125,483.25 |
| BR009 | 109 | 6 | 5.50% | 1,049,391.82 |
| BR001 | 104 | 7 | 6.73% | 872,690.27 |
| BR008 | 116 | 2 | 1.72% | 328,392.32 |

- 76 dormant accounts hold ₹13,127,799.23, which is 6.3% of all balances.
- BR002, BR006, BR010 and BR003 hold ₹7,067,855.59 of it (53.8%) in 39 accounts.
- The spread in dormancy rate (1.72% to 8.13%) is not distinguishable from chance: a chi-square test of branch against dormant yes/no gives p = 0.64. This test is a supplementary Python check (`verify/stats_and_charts.py`), not a MongoDB query. BR008's low rate rests on only 2 accounts.

**B. Closed accounts that still show a balance**

| Branch | Accounts | Balance (₹) |
|---|---:|---:|
| BR008 | 6 | 1,018,568.59 |
| BR009 | 5 | 958,766.96 |
| BR007 | 6 | 943,365.90 |
| BR003 | 5 | 875,760.15 |
| BR006 | 3 | 821,282.79 |
| BR001 | 3 | 638,693.97 |
| BR005 | 2 | 563,221.09 |
| BR004 | 2 | 460,620.69 |
| BR010 | 1 | 259,379.96 |
| BR002 | 1 | 36,056.82 |

- All 34 closed accounts show a positive balance, ₹6,575,716.92 in total (3.2% of all balances).
- BR008, BR009 and BR007 hold 17 of them and ₹2,920,701.45 (44.4%).

**C. Reconciliation:** active 1,090 / ₹187,252,986.43, dormant 76 / ₹13,127,799.23, closed 34 / ₹6,575,716.92; together 1,200 accounts and ₹206,956,502.58, matching the validation total.

### 2.7 Interpretation
Branches should be ranked by rupees at stake, not by dormancy rate, because the rate differences between branches are within normal variation for these counts. The closed-account balances are an exception that needs explaining on its own: a closed account should hold nothing.

### 2.8 Business recommendation
1. Reconcile the 34 closed accounts first. The list is short (₹65.8 lakh) and the question is simple: is the status wrong or the balance? Start with BR008, BR009 and BR007.
2. Run reactivation outreach on the 76 dormant accounts, largest balance first, beginning with the 39 accounts in BR002, BR006, BR010 and BR003.
3. Do not describe any branch as better or worse at retention on this evidence.

### 2.9 Limitations
"Dormant" is the bank's status label; there are no transaction dates, so inactivity cannot be measured or explained. The data cannot show whether closed balances are a status error, unsettled funds or a feature of how the data was produced. One snapshot, no trend.

---

## 3. Business Problem 2 – Customer Concentration and Fragmentation

### 3.1 Problem statement
Relationship managers cannot cover every customer. The bank needs to know how concentrated active balances are and whether a customer's accounts are scattered across branches.

### 3.2 Stakeholder
Head of Retail Relationship Management.

### 3.3 Business decision
Which customers receive dedicated relationship-manager coverage first, and whether coverage should be owned per customer instead of per branch.

### 3.4 Population, metrics and fields
Active accounts only (1,090 accounts, 651 customers, ₹187,252,986.43); dormant and closed accounts are excluded by design. Metrics: share of balance held by the top customers; customers and balance by number of active accounts; customers with active accounts in two or more branches. Fields: `customer_id`, `branch_id`, `account_status`, `balance_inr`.

### 3.5 Method
Stage 1 rolls accounts up to customers (`$match` active, `$group` by `customer_id` with `$sum` of balance and `$addToSet` of branches, `$addFields` branch count). Later stages rank and cut the top 65 customers (10% of 651), or segment by number of accounts. Averages divide by customers, not accounts.

### 3.6 Analysis and findings

| Segment (active accounts) | Customers | Balance (₹) | Average per customer (₹) |
|---|---:|---:|---:|
| 1 account | 354 | 62,300,814.63 | 175,991.00 |
| 2 accounts | 201 | 69,458,115.13 | 345,562.76 |
| 3+ accounts | 96 | 55,494,056.67 | 578,063.09 |

- The 65 largest active customers hold ₹47,302,678.28, which is 25.3% of active balances. The largest, C00335, holds ₹1,269,934.03 across 5 accounts in 5 branches.
- 297 customers (45.6%) hold two or more active accounts and ₹124,952,171.80 (66.7% of balance).
- Balance per account is flat across segments (about ₹166k to ₹176k, from the segment's account counts of 354, 402 and 334), so multi-account customers hold more only because they have more accounts.
- 280 customers (43.0%) have active accounts in two or more branches and hold ₹118,633,968.15 (63.4%). All 96 customers with three or more active accounts are multi-branch.

### 3.7 Interpretation
Balances are concentrated but not extremely so. The larger feature is fragmentation: the customers who matter most have their relationship split across branches, so no branch sees the whole picture.

### 3.8 Business recommendation
1. Assign relationship ownership at the customer level, not the branch level.
2. Pilot coverage on the 96 customers with three or more active accounts: 14.7% of customers, ₹55,494,056.67 (29.6% of active balance). The rule is easy to apply and needs no balance threshold. 48 of the 96 are also in the top-65 group.
3. Revisit once transaction data shows whether these customers are actually engaged.

### 3.9 Limitations
There are no customer attributes (age, income, tenure) and no transactions, so value is balance only, not profitability. One snapshot. If customer IDs in this file were assigned independently of branch, the high cross-branch share may be an artefact; check how the data was generated before acting on that finding.
