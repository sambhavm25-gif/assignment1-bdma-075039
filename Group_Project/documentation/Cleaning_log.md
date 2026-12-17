# Raw to clean


| Collection | Before | After | Action |
|---|---:|---:|---|
| Branches | 10 | 10 | No change |
| Customers | 1,000 | 1,000 | Standardise New Delhi to Delhi on C00010 |
| Accounts | 1,200 | 1,200 | Convert A000015 balance text to numeric INR 12,500.50 |
| Loans | 300 | 300 | No change |
| Transactions | 10,001 | 9,998 | Remove T0000020 (negative), T0000030 (invalid date) and the repeated T0000001 |

[Audit](../audit.json) · [Checks](../validate.py) · Generated raw files in data/raw · Clean files in data/clean

No duplicate keys, missing retained values or orphan links remained. Check exact schemas, valid categories, numeric precision, positive amounts and calendar validity on every rebuild. High balances are retained for review. The generator assigned positive balances even to closed accounts, so a closed balance is a reconciliation exception rather than proof of money owed.

**Chronology matters.** 566 accounts and 100 loans predate recorded enrolment. Do not infer product journeys. For portfolio counts we retain current links and treat statuses as a hypothetical snapshot. For failed transactions linked to customers, exclude attempts before either account opening or enrolment. Of 9,998 attempts, 2,066 fail that date rule. Of 381 failures, 298 remain eligible. Standalone transaction summaries describe recorded attempts regardless of link dates. A pre-enrolment loan or account remains a current status signal only. A joint review must first validate the source history.
