# Build the dashboard in MongoDB Atlas Charts

I could not open your course's Atlas Charts guide (adityadua.com/BDMA/atlas-charts.html), so follow it where it differs. Menu names below may vary slightly.

## 1. Load the data
1. Create a free Atlas cluster (M0), then a database user and network access for your IP.
2. Import the 5 JSON files into database `banking_analytics`, collections `customers`, `accounts`, `branches`, `loans`, `transactions` (Compass: Add Data → Import JSON file, or `mongoimport --jsonArray`).
3. Run `mongosh "$MONGO_URI" --file atlas_setup.js`. It creates 8 views and the `branch_priority_ranked` collection. The last line prints the top 3 branches, which should be Jaipur Central (3.25) and Chennai T Nagar (3.5).
4. Put the URI in `.env` and add `.env` to `.gitignore`. A leaked URI costs marks.

## 2. Connect Charts
Atlas → Charts → create a dashboard → Add data source → pick your cluster → tick the 8 views and `branch_priority_ranked` → Finish.

## 3. Create the 8 charts (data source → chart type; encoding)
| # | Data source | Chart | Encoding | Title / units |
|---|---|---|---|---|
| 1 | v_p1_inactive_by_branch | Stacked column | X `branch_name`; Y SUM `balance_inr`; Series `account_status`; sort Y desc | Dormant and closed balance by branch (INR) |
| 1b | v_p1_top_inactive_accounts | Table | all fields, sort `balance_inr` desc | 33 largest inactive accounts |
| 2 | v_p2_customer_summary | Bar | Y `full_name`; X `total_balance`; filter `rm_candidate` = true; sort desc, limit 10 | Top RM candidates (INR) |
| 3 | v_branch_review_backlog | Bar | X SUM `review_principal`; Y `branch_name`; sort desc | Loan principal under review (INR) |
| 4 | v_tx_channel_reliability | Column | X `channel`; Y `fail_pct` | Failed ÷ all transactions (%) |
| 5 | v_atm_monthly_cash | Column | X `month_name` (sort by `month`); Y `p90_daily` | 90th-percentile daily ATM withdrawals (INR) |
| 6 | v_kyc_by_city | Bar | X `nv_pct`; Y `city`; sort desc | Customers not verified (%) |
| 7 | v_customer_lifecycle | Stacked 100% column | X `city`; Y COUNT `customer_id`; Series `stage` | Customers by tenure stage |
| 8 | branch_priority_ranked | Table (or bar of `score`, sort asc) | `branch_name`, `inactive_bal`, `review_prin`, `kyc_nv_pct`, `fail_pct`, `score` | Branch priority, lower score = fix first |

Label axes with units, and put the population in each chart description (for example "1,200 accounts"). Add a text box on the dashboard with each problem's recommendation from the README, since the grade is for the decision.

## 4. Check, share, back up
- Each chart should match `results.json` (for example UPI 4.52%, July P90 about ₹2.04 L, Delhi KYC 16.9%).
- Use the dashboard's Share option to give the lecturer access or a link, then test it in a private window.
- Take screenshots or a recording as the fallback for the live demo.
