"""Single source of truth for every query. Generates the mongosh scripts and,
for verification, runs them against an in-memory Mongo emulator (mongomock)."""
import json

IS = lambda f, v: {"$eq": ["$" + f, v]}
cnt = lambda f, v: {"$sum": {"$cond": [IS(f, v), 1, 0]}}
amt = lambda f, v: {"$sum": {"$cond": [IS(f, v), "$balance_inr", 0]}}

# ---------- validation (run on raw collection `accounts`) ----------
VALIDATION = {
 "V1_total_documents": ("count", {}),
 "V2_duplicate_account_id": ("agg", [
    {"$group": {"_id": "$account_id", "n": {"$sum": 1}}},
    {"$match": {"n": {"$gt": 1}}}, {"$count": "duplicate_ids"}]),
 "V3_missing_or_null_fields": ("count", {"$or": [
    {f: {"$in": [None, ""]}} for f in
    ["account_id","customer_id","branch_id","account_type","account_status","opened_date","balance_inr"]]}),
 "V4_bad_id_format": ("count", {"$or": [
    {"account_id": {"$not": {"$regex": "^A[0-9]{6}$"}}},
    {"customer_id": {"$not": {"$regex": "^C[0-9]{5}$"}}},
    {"branch_id": {"$not": {"$regex": "^BR[0-9]{3}$"}}}]}),
 "V5_invalid_category": ("count", {"$or": [
    {"account_type": {"$nin": ["savings","current"]}},
    {"account_status": {"$nin": ["active","dormant","closed"]}}]}),
 "V6_balance_not_numeric_or_negative": ("count", {"$or": [
    {"balance_inr": {"$not": {"$type": "double"}}}, {"balance_inr": {"$lt": 0}}]}),
 "V7_bad_date_format": ("count", {"opened_date": {"$not": {"$regex": "^(20[0-2][0-9])-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$"}}}),
 "V8_opened_after_2026_12_13": ("count", {"opened_date": {"$gt": "2026-12-13"}}),
 "V9_closed_with_nonzero_balance": ("count", {"account_status": "closed", "balance_inr": {"$gt": 0}}),
 "V10_date_and_balance_range": ("agg", [{"$group": {"_id": None,
    "first_opened": {"$min": "$opened_date"}, "last_opened": {"$max": "$opened_date"},
    "min_balance": {"$min": "$balance_inr"}, "max_balance": {"$max": "$balance_inr"},
    "total_balance": {"$sum": "$balance_inr"}}}, {"$project": {"_id": 0}}]),
}

# ---------- Problem 1 : dormant / closed money by branch ----------
P1A = [
 {"$group": {"_id": "$branch_id", "accounts": {"$sum": 1},
             "dormant_accounts": cnt("account_status","dormant"),
             "dormant_balance_inr": amt("account_status","dormant")}},
 {"$match": {"accounts": {"$gte": 100}}},                      # volume floor
 {"$project": {"_id": 0, "branch": "$_id", "accounts": 1, "dormant_accounts": 1,
    "dormant_rate_pct": {"$round": [{"$multiply": [{"$divide": ["$dormant_accounts","$accounts"]}, 100]}, 2]},
    "dormant_balance_inr": {"$round": ["$dormant_balance_inr", 2]}}},
 {"$sort": {"dormant_balance_inr": -1}},
]
P1B = [
 {"$match": {"account_status": "closed", "balance_inr": {"$gt": 0}}},
 {"$group": {"_id": "$branch_id", "closed_accounts_with_balance": {"$sum": 1},
             "stranded_balance_inr": {"$sum": "$balance_inr"}}},
 {"$project": {"_id": 0, "branch": "$_id", "closed_accounts_with_balance": 1,
               "stranded_balance_inr": {"$round": ["$stranded_balance_inr", 2]}}},
 {"$sort": {"stranded_balance_inr": -1}},
]
P1C = [  # status totals, for reconciliation with P1A / P1B
 {"$group": {"_id": "$account_status", "accounts": {"$sum": 1}, "balance_inr": {"$sum": "$balance_inr"}}},
 {"$project": {"_id": 0, "status": "$_id", "accounts": 1, "balance_inr": {"$round": ["$balance_inr", 2]}}},
 {"$sort": {"accounts": -1}},
]

# ---------- Problem 2 : active-customer concentration ----------
CUSTOMER_ROLLUP = [
 {"$match": {"account_status": "active"}},
 {"$group": {"_id": "$customer_id", "active_accounts": {"$sum": 1},
             "total_balance_inr": {"$sum": "$balance_inr"}, "branches": {"$addToSet": "$branch_id"}}},
 {"$addFields": {"branch_count": {"$size": "$branches"}}},
]
P2A = CUSTOMER_ROLLUP + [  # top 10 customers
 {"$sort": {"total_balance_inr": -1}}, {"$limit": 10},
 {"$project": {"_id": 0, "customer_id": "$_id", "active_accounts": 1, "branch_count": 1,
               "total_balance_inr": {"$round": ["$total_balance_inr", 2]}}},
]
P2B = CUSTOMER_ROLLUP + [  # top 65 of 651 customers (top ~10%) vs everyone
 {"$sort": {"total_balance_inr": -1}}, {"$limit": 65},
 {"$group": {"_id": None, "customers": {"$sum": 1}, "balance_inr": {"$sum": "$total_balance_inr"}}},
 {"$project": {"_id": 0, "customers": 1, "balance_inr": {"$round": ["$balance_inr", 2]}}},
]
P2B_ALL = CUSTOMER_ROLLUP + [
 {"$group": {"_id": None, "customers": {"$sum": 1}, "balance_inr": {"$sum": "$total_balance_inr"}}},
 {"$project": {"_id": 0, "customers": 1, "balance_inr": {"$round": ["$balance_inr", 2]}}},
]
P2C = CUSTOMER_ROLLUP + [  # segment by number of active accounts
 {"$addFields": {"segment": {"$cond": [{"$gte": ["$active_accounts", 3]}, "3+ accounts",
                   {"$cond": [{"$eq": ["$active_accounts", 2]}, "2 accounts", "1 account"]}]}}},
 {"$group": {"_id": "$segment", "customers": {"$sum": 1}, "balance_inr": {"$sum": "$total_balance_inr"},
             "avg_balance_per_customer_inr": {"$avg": "$total_balance_inr"}}},
 {"$project": {"_id": 0, "segment": "$_id", "customers": 1,
               "balance_inr": {"$round": ["$balance_inr", 2]},
               "avg_balance_per_customer_inr": {"$round": ["$avg_balance_per_customer_inr", 2]}}},
 {"$sort": {"segment": 1}},
]
P2D = CUSTOMER_ROLLUP + [  # customers whose active accounts sit in >1 branch
 {"$match": {"branch_count": {"$gte": 2}}},
 {"$group": {"_id": None, "customers": {"$sum": 1}, "balance_inr": {"$sum": "$total_balance_inr"}}},
 {"$project": {"_id": 0, "customers": 1, "balance_inr": {"$round": ["$balance_inr", 2]}}},
]
PROBLEMS = {"P1A_dormant_by_branch": P1A, "P1B_closed_with_balance_by_branch": P1B, "P1C_status_reconciliation": P1C,
            "P2A_top10_customers": P2A, "P2B_top65_customers": P2B, "P2B_all_active_customers": P2B_ALL,
            "P2C_segments_by_active_accounts": P2C, "P2D_multi_branch_customers": P2D}
