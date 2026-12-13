# Cleaning and Validation Log

Scripts: `queries/01_validation.js` (checks) and `queries/02_cleaning.js` (cleaning). Counts below come from the scripts' pipelines; the Compass column lists your saved Assignment-1 pipeline that performs the same or a similar check, to attach as evidence.

## Validation

| ID | Check | Result | Compass pipeline that covers it |
|---|---|---|---|
| V1 | Total documents | 1,200 | Q1_total_accounts |
| V2 | Duplicate `account_id` | 0 | Q15_duplicate_account_ids |
| V3 | Missing, null or empty fields | 0 | Q13, Q20, Q21, Q22, Q23 (missing IDs, types, statuses, balances, dates) |
| V4 | ID format (`A######`, `C#####`, `BR###`) | 0 bad | Q27_Whitespace_Account_IDs (partial) |
| V5 | Invalid type or status values | 0 | Q24_Invalid_Account_Types, Q25_Invalid_Account_Statuses |
| V6 | Non-numeric or negative balance | 0 | Q14_negative_account_balances |
| V7 | Bad date format | 0 | Q39_Account_Date_Format_Check |
| V8 | Opened after 2026-12-13 | 0 | **Not covered – run `01_validation.js`** |
| V9 | Closed accounts with balance > 0 | **34 of 34 closed accounts** | **Not covered – run `01_validation.js`** |
| V10 | Balance range and total | ₹586.28 – ₹349,983.99; total ₹206,956,502.58 | Q10_total_balance_across_all_accounts |
| V11 | Accounts with no matching customer | 0 | Q16_accounts_without_matching_customers |
| V12 | Accounts with no matching branch | 0 | Q17_accounts_without_matching_branch |

## Cleaning actions

| Action | Records | Reason |
|---|---|---|
| Converted `opened_date` from string to Date | 1,200 | Enables date queries |
| Added `closed_nonzero_balance` flag | 34 flagged | Closed accounts should hold zero; kept, not deleted, because the balance may be genuine and needs investigation |
| Records removed | 0 | No duplicates, missing values or invalid values were found |

## After-cleaning checks

`Account_clean` has 1,200 documents; all dates are Date type; 34 documents are flagged; total balance equals the raw total (₹206,956,502.58).

## Reconciliation

Active 1,090 (₹187,252,986.43) + dormant 76 (₹13,127,799.23) + closed 34 (₹6,575,716.92) = 1,200 accounts and ₹206,956,502.58.
