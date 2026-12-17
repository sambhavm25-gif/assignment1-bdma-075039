# Decision report

Assumed portfolio reference 13 December 2026. Activity covers calendar 2025. All figures describe the synthetic sample. [Validation and temporal limitations](Data_Model.md) apply to every decision.

## G1 · Branch Priority · Which branches should pilot a joint review?

Whole group · Branch Priority · Stakeholder: Regional operations director

**Jaipur Central and Mumbai Fort tie with 9 cases each.** Pilot both branches. Together they cover 18 of 60 cases (30%). Check customer IDs before contacting anyone.

Join on branch_id and customer_id after resolving account_id. Count each pair once for two or more distinct flags. KYC applies at account offices, reviews at loan offices and failed activity at servicing offices. Snapshot labels can coexist with historical flags without occurring on the same day.

At least two distinct signals at one branch. Repeated failures count once. A customer can appear at several branches.

[Pipeline](G1.js) · [Chart](G1.png) · [Controls](Checks.md)

| _id | cases | branch |
|---|---|---|
| BR006 | 9 | Jaipur Central |
| BR007 | 9 | Mumbai Fort |
| BR003 | 8 | Dwarka |
| BR002 | 5 | Karol Bagh |
| BR004 | 5 | Noida Sector 18 |
| BR005 | 5 | Gurugram Cyber City |
| BR008 | 5 | Pune Camp |
| BR009 | 5 | Bengaluru MG Road |
| BR010 | 5 | Chennai T Nagar |
| BR001 | 4 | Connaught Place |

## A1 · Where should Operations reconcile balances first?

Sambhav Mittal 075039 · Accounts · Stakeholder: Account operations lead

**Jaipur Central holds ₹26.23 lakh across 13 flagged accounts.** Review the three closed balances separately. Start the dormant queue with A000380 at ₹349,194.37.

Group positive balance_inr by branch_id for dormant and closed account_status. Sum integer paise then divide by 100. The [queue](queue.js) ranks individual balances. Jaipur leads Dwarka by INR 88,808.64.

76 dormant and 34 closed accounts hold ₹19,703,516.15 in total. Confirm ledger status before action.

[Pipeline](A1.js) · [Chart](A1.png) · [Controls](Checks.md)

| _id | accounts | closed | INR |
|---|---|---|---|
| BR006 | 13 | 3 | 2,623,257.91 |
| BR003 | 15 | 5 | 2,534,449.27 |
| BR007 | 15 | 6 | 2,158,381.63 |
| BR005 | 10 | 2 | 2,032,191.34 |
| BR010 | 10 | 1 | 2,016,127.19 |
| BR009 | 11 | 5 | 2,008,158.78 |
| BR002 | 11 | 1 | 1,886,500.94 |
| BR004 | 7 | 2 | 1,586,103.94 |
| BR001 | 10 | 3 | 1,511,384.24 |
| BR008 | 8 | 6 | 1,346,960.91 |

## A2 · Who needs one relationship manager across branches?

Sambhav Mittal 075039 · Accounts · Stakeholder: Relationship manager

**C00335 holds ₹12.70 lakh across five branches.** Start with C00335 and check for duplicate coverage. The ten largest holders represent 5.33% of active balances.

Filter active accounts and group by customer_id. Count distinct branch_id values and rank total balance. C00335 has five active accounts at five branches. C00760 also has five accounts but uses three offices. The proposed ten slots illustrate finite capacity.

Sum active accounts per customer. The chart shows ten of 651 holders for a ten-slot pilot. Balance alone cannot establish profitability.

[Pipeline](A2.js) · [Chart](A2.png) · [Controls](Checks.md)

| _id | accounts | INR | branches |
|---|---|---|---|
| C00335 | 5 | 1,269,934.03 | 5 |
| C00760 | 5 | 1,062,159.67 | 3 |
| C00131 | 5 | 1,034,208.43 | 4 |
| C00343 | 4 | 1,014,190.56 | 4 |
| C00130 | 4 | 964,525.17 | 3 |
| C00408 | 7 | 960,871.94 | 6 |
| C00285 | 4 | 940,969.93 | 3 |
| C00949 | 5 | 940,904.41 | 4 |
| C00592 | 4 | 912,743.41 | 3 |
| C00281 | 4 | 881,427.39 | 3 |

## L1 · Where is the largest loan review backlog?

Suyash Raj Sitlani 075046 · Loans · Stakeholder: Lending operations manager

**Pune Camp has 7 of the 25 open reviews.** Inspect the seven files at Pune Camp first. Review dates are missing, so obtain queue age before moving staff.

Join Loans.branch_id to Branches.branch_id and count loan_status under_review. Pune Camp accounts for 28% of all review files. This is a count-based staffing decision.

Count under_review records by originating branch. Pune has 28 loans overall. Backlog size does not measure processing speed.

[Pipeline](L1.js) · [Chart](L1.png) · [Controls](Checks.md)

| _id | branch | loans | reviews |
|---|---|---|---|
| BR008 | Pune Camp | 28 | 7 |
| BR009 | Bengaluru MG Road | 40 | 4 |
| BR010 | Chennai T Nagar | 24 | 4 |
| BR001 | Connaught Place | 24 | 3 |
| BR006 | Jaipur Central | 31 | 2 |
| BR007 | Mumbai Fort | 33 | 2 |
| BR002 | Karol Bagh | 30 | 1 |
| BR004 | Noida Sector 18 | 26 | 1 |
| BR005 | Gurugram Cyber City | 34 | 1 |
| BR003 | Dwarka | 30 | 0 |

## L2 · Which origination cohort merits a closure audit?

Suyash Raj Sitlani 075046 · Loans · Stakeholder: Loan portfolio analyst

**22 of 61 loans from 2024 are marked closed.** Check the 2024 cohort for product mix and coding differences before changing loan policy.

Group by the year of start_date and count closed loan_status. Minimum 40 loans limits a single status change to 2.5 percentage points. 2025 starts cover only part of that year. Closure is a status snapshot, not time to repayment.

Closed records divided by all loans started that year, including reviews. All cohorts have ≥40 loans. No closure date or maturity is available.

[Pipeline](L2.js) · [Chart](L2.png) · [Controls](Checks.md)

| _id | loans | closed | pct |
|---|---|---|---|
| 2020 | 42 | 5 | 11.90 |
| 2021 | 57 | 10 | 17.54 |
| 2022 | 50 | 11 | 22.00 |
| 2023 | 40 | 13 | 32.50 |
| 2024 | 61 | 22 | 36.07 |
| 2025 | 50 | 7 | 14.00 |

## C1 · Where should KYC follow-ups begin?

Piyush Deswal 075036 · Customers · Stakeholder: KYC team lead

**Hyderabad leads by count, Delhi by rate.** Plan 17 checks in Hyderabad. Review Delhi separately, where 15 of 89 records (16.85%) lack verified status.

Group kyc_status by customer city. Rank rates only above or at 80 customers so one record changes a share by at most 1.25 percentage points. Hyderabad has 14 pending and three rejected records. Delhi has 14 pending and one rejected.

Pending plus rejected divided by all customers in each city. At least 80 records per city. Verify status before outreach.

[Pipeline](C1.js) · [Chart](C1.png) · [Controls](Checks.md)

| _id | customers | pending | rejected | cases | pct |
|---|---|---|---|---|---|
| Hyderabad | 125 | 14 | 3 | 17 | 13.60 |
| Delhi | 89 | 14 | 1 | 15 | 16.85 |
| Mumbai | 101 | 12 | 2 | 14 | 13.86 |
| Noida | 107 | 9 | 3 | 12 | 11.21 |
| Bengaluru | 102 | 6 | 5 | 11 | 10.78 |
| Gurugram | 101 | 9 | 1 | 10 | 9.90 |
| Pune | 101 | 8 | 2 | 10 | 9.90 |
| Chennai | 95 | 5 | 4 | 9 | 9.47 |
| Jaipur | 93 | 5 | 2 | 7 | 7.53 |
| Lucknow | 86 | 6 | 1 | 7 | 8.14 |

## C2 · Which city needs the most onboarding support?

Piyush Deswal 075036 · Customers · Stakeholder: Customer service lead

**Hyderabad has 16 new customers out of 125.** Plan onboarding in Hyderabad and a separate retention review for its 74 long-standing customers.

Compare customer_since with the first and fifth anniversaries at the reference date. One year covers onboarding, five years marks an illustrative retention group. City counts size the workload. They cannot predict attrition.

At 13 Dec 2026, 72 customers have under one year, 335 have one to under five years and 593 have at least five years.

[Pipeline](C2.js) · [Chart](C2.png) · [Controls](Checks.md)

| _id | new | established | long |
|---|---|---|---|
| Hyderabad | 16 | 35 | 74 |
| Gurugram | 8 | 36 | 57 |
| Jaipur | 8 | 29 | 56 |
| Bengaluru | 7 | 35 | 60 |
| Lucknow | 7 | 29 | 50 |
| Mumbai | 6 | 32 | 63 |
| Noida | 6 | 40 | 61 |
| Delhi | 5 | 27 | 57 |
| Pune | 5 | 38 | 58 |
| Chennai | 4 | 34 | 57 |

## T1 · Which channel needs a reliability review?

Harsh Sharma 075025 · Transactions · Stakeholder: Payment service manager

**UPI has the highest failure share at 4.52%.** Investigate UPI error logs first. Branches recorded 90 failures versus 88 on UPI but handled 104 more attempts.

Count failures by channel across every status. A floor of 1,000 caps the effect of one changed status at 0.1 percentage points. Every channel exceeds 1,900 attempts. The difference may be random.

2025 failures divided by all channel attempts, including pending. At least 1,000 attempts. The gap is only 0.13 percentage points.

[Pipeline](T1.js) · [Chart](T1.png) · [Controls](Checks.md)

| _id | attempts | failed | pending | failurePct |
|---|---|---|---|---|
| UPI | 1946 | 88 | 31 | 4.52 |
| branch | 2050 | 90 | 34 | 4.39 |
| internet_banking | 2039 | 75 | 36 | 3.68 |
| mobile_app | 2027 | 70 | 45 | 3.45 |
| ATM | 1936 | 58 | 28 | 3.00 |

## T2 · Which month needs the highest daily ATM cash supply?

Harsh Sharma 075025 · Transactions · Stakeholder: Cash logistics manager

**February averaged ₹93,600 a day.** Stress-test daily replenishment against February. Use July for monthly funding planning at ₹2,723,421.11.

Filter transaction_type withdrawal, channel ATM and status success. Aggregate amount_inr by transaction_date month. February has 73 withdrawals over 28 days and July has 65 over 31. Even the smallest month has 38 observations. Calendar coverage rather than transaction volume defines the denominator.

656 successful ATM withdrawals in 2025. Divide each monthly value by calendar days, including zero days. Terminal peaks are unknown.

[Pipeline](T2.js) · [Chart](T2.png) · [Controls](Checks.md)

| _id | withdrawals | days | dailyINR |
|---|---|---|---|
| 2025-02 | 73 | 28 | 93,600.08 |
| 2025-07 | 65 | 31 | 87,852.29 |
| 2025-10 | 65 | 31 | 79,670.85 |
| 2025-11 | 58 | 30 | 74,677.63 |
| 2025-05 | 60 | 31 | 73,688.20 |
| 2025-12 | 55 | 31 | 68,207.15 |
| 2025-01 | 49 | 31 | 63,434.48 |
| 2025-08 | 50 | 31 | 60,959.33 |
| 2025-09 | 52 | 30 | 58,499.40 |
| 2025-04 | 52 | 30 | 56,269.33 |
| 2025-03 | 39 | 31 | 48,915.66 |
| 2025-06 | 38 | 30 | 45,830.36 |


## B1 · Branch servicing load

Manjeet Kumar 075031 · Branches · Stakeholder: Branch operations manager

At the 13 December 2026 reference date, join each branch to accounts by branch_id. Count only active accounts, including each account once. All ten branches together reconcile to 1,090 active accounts. Dwarka has 120 active accounts and Mumbai Fort has 119. Compare service visits and staff hours at both offices before changing staffing. The 1,090 active accounts indicate potential demand. A customer can hold several accounts. No visit or staffing data is available.

[Pipeline](queries/B1.js) · [Chart](B1.png) · [Results](output/B1.png)

| Branch | Active accounts |
|---|---:|
| Dwarka | 120 |
| Mumbai Fort | 119 |
| Jaipur Central | 115 |
| Karol Bagh | 112 |
| Noida Sector 18 | 109 |
| Gurugram Cyber City | 109 |
| Pune Camp | 108 |
| Chennai T Nagar | 106 |
| Bengaluru MG Road | 98 |
| Connaught Place | 94 |
