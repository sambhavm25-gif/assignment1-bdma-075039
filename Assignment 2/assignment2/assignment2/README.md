# BDMA Assignment 2 — Two Business Problems, Analysed With MongoDB

**Student:** Sambhav Mittal · **Roll no.:** 075039 · **Dataset:** `data/accounts.json` (1,200 bank accounts)

> AI-use disclosure: Claude (Anthropic) was used to draft the queries, validation checks and write-up; I reviewed and can explain every query and number.

## 1\. Dataset

|Item|Detail|
|-|-|
|Source / licence|Supplied for this assignment as `accounts.json` — **<confirm source and permission with the instructor and fill in>**. Not presented as real observations unless the source says so.|
|Record meaning|One document = one bank account (a customer can hold several).|
|Period|`opened\_date` from 2016-01-01 to 2026-09-03. Balances are a single snapshot; the snapshot date is not given.|
|Size|1,200 accounts · 683 customers · 10 branches (BR001–BR010)|
|Currency|INR (`balance\_inr`)|

**Data dictionary**

|Field|Type|Meaning|Allowed values|Missing valid?|
|-|-|-|-|-|
|`account\_id`|string|Unique account key|`A` + 6 digits|No|
|`customer\_id`|string|Owning customer (not unique; reference)|`C` + 5 digits|No|
|`branch\_id`|string|Branch holding the account (reference)|`BR001`–`BR010`|No|
|`account\_type`|string|Product|`savings`, `current`|No|
|`account\_status`|string|Lifecycle state|`active`, `dormant`, `closed`|No|
|`opened\_date`|string → Date|Opening date|`YYYY-MM-DD`, not in future|No|
|`balance\_inr`|double|Balance in rupees|≥ 0|No|

**Relationships.** `accounts.customer\_id` → customer and `accounts.branch\_id` → branch. The file holds only accounts: there is **no customer or branch collection**, so reference integrity cannot be tested, only ID format. Each account is a flat document; nothing is embedded because nothing here is read together with a parent.

## 2\. Validation and cleaning (`scripts/01\_validate\_and\_clean.js`)

|Check|Result|Action|
|-|-|-|
|V1 documents|1,200|—|
|V2 duplicate `account\_id`|0|none needed|
|V3 missing / null / empty fields|0|none needed|
|V4 ID format|0 bad|none needed|
|V5 invalid category values|0|none needed|
|V6 non-numeric or negative balance|0|none needed|
|V7 bad date format|0|dates converted from string to `Date`|
|V8 opened after 2026-12-13|0|none needed|
|**V9 closed accounts with balance > 0**|**34 of 34 closed accounts**|**flagged** `closed\_nonzero\_balance: true`, **not deleted**|
|V10 range|balance ₹586.28–₹349,983.99; total ₹206,956,502.58|reference total for reconciliation|

Nothing was removed (1,200 raw → 1,200 clean; total balance identical before and after). V9 is the only issue, and it is investigated as Problem 1B rather than deleted.

## 3\. Problem 1 — Dormant and closed-account money

* **Stakeholder:** Head of Branch Operations. **Decision:** which branches and accounts to work first for (a) dormant-account reactivation and (b) closed-account balance clean-up.
* **Population:** all 1,200 accounts, one snapshot. **Metrics:** dormant accounts and ₹ dormant balance by branch; closed accounts with balance > 0 and ₹ stranded.
* **Fields used:** `branch\_id`, `account\_status`, `balance\_inr`.
* **Method:** `$group` by branch with conditional `$sum` (numerator = dormant, denominator = all accounts in the branch), `$match` volume floor (≥100 accounts; all 10 branches pass, smallest is 104), then `$project` and `$sort` by ₹.

|Branch|Accounts|Dormant|Dormant rate|Dormant balance (₹)|
|-|-|-|-|-|
|BR002|123|10|8.13%|1,850,444.12|
|BR006|128|10|7.81%|1,801,975.12|
|BR010|116|9|7.76%|1,756,747.23|
|BR003|135|10|7.41%|1,658,689.12|
|BR005|119|8|6.72%|1,468,970.25|
|BR007|134|9|6.72%|1,215,015.73|
|BR004|116|5|4.31%|1,125,483.25|
|BR009|109|6|5.50%|1,049,391.82|
|BR001|104|7|6.73%|872,690.27|
|BR008|116|2|1.72%|328,392.32|

Closed accounts still holding money (P1B): BR008 6 / ₹1,018,568.59, BR009 5 / ₹958,766.96, BR007 6 / ₹943,365.90, BR003 5 / ₹875,760.15, BR006 3 / ₹821,282.79, BR001 3 / ₹638,693.97, BR005 2 / ₹563,221.09, BR004 2 / ₹460,620.69, BR010 1 / ₹259,379.96, BR002 1 / ₹36,056.82.

**Reconciliation (P1C):** active 1,090 / ₹187,252,986.43 + dormant 76 / ₹13,127,799.23 + closed 34 / ₹6,575,716.92 = 1,200 accounts / ₹206,956,502.58, which equals V10.

**Findings**

1. 76 dormant accounts hold ₹13,127,799.23 (6.3% of all balances). BR002, BR006, BR010 and BR003 hold ₹7,067,855.59 of it (53.8%) in 39 accounts.
2. The dormancy-rate gap between branches (1.72% to 8.13%) is **not distinguishable from chance** (chi-square test across branches, p = 0.64; a supplementary Python check, not a MongoDB query). BR008's 1.72% rests on 2 accounts. Branches should therefore be prioritised by rupees at stake, not by rate.
3. All 34 closed accounts still show a positive balance, totalling ₹6,575,716.92 (3.2% of all balances). BR008, BR009 and BR007 hold 17 of them and ₹2,920,701.45 (44.4%).

**Recommendation.** (1) First reconcile the 34 closed accounts, a short list worth ₹65.8 lakh, starting with BR008, BR009 and BR007: confirm whether the status or the balance is wrong. (2) Then run reactivation outreach on the 76 dormant accounts, largest balance first, beginning with the 39 in BR002, BR006, BR010 and BR003. Do not label any branch "worse at retention" on this evidence.

**Limitations.** "Dormant" is the bank's status label; there are no transaction dates, so inactivity cannot be measured or explained. The data cannot say whether closed balances are a status error, unsettled funds, or a data-generation artefact. One snapshot only; no trend.

## 4\. Problem 2 — Customer concentration and fragmentation

* **Stakeholder:** Head of Retail Relationship Management. **Decision:** which customers get dedicated relationship-manager coverage first, and whether coverage should be owned per customer rather than per branch.
* **Population:** **active** accounts only (1,090 accounts, 651 customers, ₹187,252,986.43). Dormant and closed accounts are excluded by design. **Metrics:** share of balance held by top customers; customers and balance by number of active accounts; customers spanning 2+ branches.
* **Fields used:** `customer\_id`, `branch\_id`, `account\_status`, `balance\_inr`.
* **Method:** stage 1 rolls accounts up to customers (`$match` active → `$group` by `customer\_id` with `$sum` and `$addToSet` of branches → `$addFields` branch count). Later stages rank, cut the top 65 (10% of 651) or segment. Averages divide by **customers**, not accounts.

|Segment (active accounts)|Customers|Balance (₹)|Avg per customer (₹)|Avg per account (₹)\*|
|-|-|-|-|-|
|1 account|354|62,300,814.63|175,991.00|175,991|
|2 accounts|201|69,458,115.13|345,562.76|172,781|
|3+ accounts|96|55,494,056.67|578,063.09|166,150|

\*Per-account figure derived from the segment's account counts (354 / 402 / 334 accounts) as a check; not a pipeline output.

**Findings**

1. The 65 largest active customers hold ₹47,302,678.28, i.e. 25.3% of active balances: concentrated but not extreme. The largest, C00335, holds ₹1,269,934.03 across 5 accounts in 5 branches.
2. 297 customers (45.6%) hold 2+ active accounts and ₹124,952,171.80 (66.7% of balance). Balance per customer rises with account count, but **balance per account is flat (about ₹166k–176k)**, so multi-account customers are worth more because they hold more accounts, not because their accounts are bigger.
3. 280 customers (43.0%) have active accounts in 2+ branches and hold ₹118,633,968.15 (63.4%). All 96 customers with 3+ active accounts are multi-branch. No single branch sees the whole relationship.

**Recommendation.** Assign relationship ownership at the customer level and pilot coverage on the 96 customers with 3+ active accounts (14.7% of customers, ₹55,494,056.67, 29.6% of active balance). The criterion is easy to apply and needs no balance threshold. 48 of the 96 are also in the top-65 balance group, so the pilot reaches both. Revisit once transaction data shows whether these customers are actually engaged.

**Limitations.** No customer attributes (age, income, products, tenure) and no transactions, so "value" is balance only, not profitability. Balances are one snapshot. If customer IDs in this file were assigned independently of branch, the high cross-branch share may be an artefact; check how the data was generated before acting on Finding 3.

## 5\. How to run

```bash
cp .env.example .env            # put your Atlas URI in .env (never commit it)
export $(cat .env | xargs)
mongoimport --uri "$MONGODB\_URI" --db bdma\_a2 --collection accounts --jsonArray --file data/accounts.json
mongosh "$MONGODB\_URI" --file scripts/01\_validate\_and\_clean.js
mongosh "$MONGODB\_URI" --file scripts/02\_problem1.js
mongosh "$MONGODB\_URI" --file scripts/03\_problem2.js
```

`results/outputs.json` holds every query's output. `verify/` contains the Python source the scripts were generated from and the check that reran each pipeline against an in-memory Mongo emulator and cross-checked totals with pandas.

> \*\*Before you submit:\*\* `results/outputs.json` was produced with an emulator because no MongoDB server was available here. Run the three scripts on your own Atlas/mongosh, confirm the numbers match this README, and add a screenshot of the real output. Fill in your name, roll number and the data source line.

