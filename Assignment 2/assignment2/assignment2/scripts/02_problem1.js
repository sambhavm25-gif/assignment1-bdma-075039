// Run with:  mongosh "$MONGODB_URI" --file scripts/02_problem1.js
// Database: bdma_a2   Collections: accounts (raw), accounts_clean (validated)
use('bdma_a2');

// P1A. Ranked by rupees dormant (rates shown, but see README: rate gaps are within noise). Floor: branch must have >=100 accounts.
print('--- P1A dormant accounts and balance by branch ---');
printjson(db.accounts_clean.aggregate([
  {
    "$group": {
      "_id": "$branch_id",
      "accounts": {
        "$sum": 1
      },
      "dormant_accounts": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$account_status",
                "dormant"
              ]
            },
            1,
            0
          ]
        }
      },
      "dormant_balance_inr": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$account_status",
                "dormant"
              ]
            },
            "$balance_inr",
            0
          ]
        }
      }
    }
  },
  {
    "$match": {
      "accounts": {
        "$gte": 100
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "branch": "$_id",
      "accounts": 1,
      "dormant_accounts": 1,
      "dormant_rate_pct": {
        "$round": [
          {
            "$multiply": [
              {
                "$divide": [
                  "$dormant_accounts",
                  "$accounts"
                ]
              },
              100
            ]
          },
          2
        ]
      },
      "dormant_balance_inr": {
        "$round": [
          "$dormant_balance_inr",
          2
        ]
      }
    }
  },
  {
    "$sort": {
      "dormant_balance_inr": -1
    }
  }
]).toArray());

// P1B. Closed accounts should hold zero. Numerator: closed AND balance>0.
print('--- P1B closed accounts still holding a balance, by branch ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "closed",
      "balance_inr": {
        "$gt": 0
      }
    }
  },
  {
    "$group": {
      "_id": "$branch_id",
      "closed_accounts_with_balance": {
        "$sum": 1
      },
      "stranded_balance_inr": {
        "$sum": "$balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "branch": "$_id",
      "closed_accounts_with_balance": 1,
      "stranded_balance_inr": {
        "$round": [
          "$stranded_balance_inr",
          2
        ]
      }
    }
  },
  {
    "$sort": {
      "stranded_balance_inr": -1
    }
  }
]).toArray());

// P1C. Must equal 1200 accounts and the V10 total balance.
print('--- P1C status totals (reconciliation) ---');
printjson(db.accounts_clean.aggregate([
  {
    "$group": {
      "_id": "$account_status",
      "accounts": {
        "$sum": 1
      },
      "balance_inr": {
        "$sum": "$balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "status": "$_id",
      "accounts": 1,
      "balance_inr": {
        "$round": [
          "$balance_inr",
          2
        ]
      }
    }
  },
  {
    "$sort": {
      "accounts": -1
    }
  }
]).toArray());

