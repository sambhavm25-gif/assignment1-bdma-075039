# Dataset Description

| Item | Detail |
|---|---|
| File | `accounts.json` (JSON array of documents) |
| Source / licence | Supplied for this assignment — **<confirm the source and any licence with the instructor and fill in>** |
| Record meaning | One document is one bank account; a customer can hold several accounts |
| Size | 1,200 accounts, 683 customers, 10 branches (BR001–BR010) |
| Account types | 974 savings, 226 current |
| Account status | 1,090 active, 76 dormant, 34 closed |
| Opening dates | 2016-01-01 to 2026-09-03 |
| Balances | ₹586.28 to ₹349,983.99; total ₹206,956,502.58; one snapshot, snapshot date not given |
| Currency | Indian rupees (`balance_inr`) |

## Database layout

Database `Banking_Analytics` holds `Account` (this dataset, flat documents), plus `Customers` and `Branches`, which `account.customer_id` and `account.branch_id` refer to, and `Loans` and `Transactions`, which this assignment does not use. Accounts are stored flat because they are queried on their own and rolled up by customer or branch in pipelines; nothing is embedded.

## Limits of the data

There are no transaction dates, so "dormant" is the bank's status label and inactivity cannot be measured. Balances are a single snapshot, so no trend can be shown.
