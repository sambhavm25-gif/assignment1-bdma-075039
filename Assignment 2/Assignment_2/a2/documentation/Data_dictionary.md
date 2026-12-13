# Data Dictionary

| Field | Type (original → cleaned) | Meaning | Allowed values / format | Missing allowed? |
|---|---|---|---|---|
| `account_id` | string | Unique account key | `A` + 6 digits | No |
| `customer_id` | string | Owning customer; reference to `Customers` | `C` + 5 digits | No |
| `branch_id` | string | Branch holding the account; reference to `Branches` | `BR001`–`BR010` | No |
| `account_type` | string | Product type | `savings`, `current` | No |
| `account_status` | string | Lifecycle state | `active`, `dormant`, `closed` | No |
| `opened_date` | string → **Date** | Date the account was opened | `YYYY-MM-DD`, not in the future | No |
| `balance_inr` | double | Balance in rupees at snapshot | ≥ 0 | No |
| `closed_nonzero_balance` | boolean (**added**) | `true` when status is closed and balance > 0 | `true` / `false` | No |

`_id` is the MongoDB-generated ObjectId.
