// Run with:  mongosh "$MONGODB_URI" --file scripts/03_problem2.js
// Database: bdma_a2   Collections: accounts (raw), accounts_clean (validated)
use('bdma_a2');

// P2A. Customer roll-up first ($group on customer_id), then rank.
print('--- P2A top 10 active customers ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "active_accounts": {
        "$sum": 1
      },
      "total_balance_inr": {
        "$sum": "$balance_inr"
      },
      "branches": {
        "$addToSet": "$branch_id"
      }
    }
  },
  {
    "$addFields": {
      "branch_count": {
        "$size": "$branches"
      }
    }
  },
  {
    "$sort": {
      "total_balance_inr": -1
    }
  },
  {
    "$limit": 10
  },
  {
    "$project": {
      "_id": 0,
      "customer_id": "$_id",
      "active_accounts": 1,
      "branch_count": 1,
      "total_balance_inr": {
        "$round": [
          "$total_balance_inr",
          2
        ]
      }
    }
  }
]).toArray());

// P2B numerator: balance of the 65 largest active customers.
print('--- P2B top 65 customers (top ~10% of 651) ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "active_accounts": {
        "$sum": 1
      },
      "total_balance_inr": {
        "$sum": "$balance_inr"
      },
      "branches": {
        "$addToSet": "$branch_id"
      }
    }
  },
  {
    "$addFields": {
      "branch_count": {
        "$size": "$branches"
      }
    }
  },
  {
    "$sort": {
      "total_balance_inr": -1
    }
  },
  {
    "$limit": 65
  },
  {
    "$group": {
      "_id": null,
      "customers": {
        "$sum": 1
      },
      "balance_inr": {
        "$sum": "$total_balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "customers": 1,
      "balance_inr": {
        "$round": [
          "$balance_inr",
          2
        ]
      }
    }
  }
]).toArray());

// P2B denominator: all active customers and balance.
print('--- P2B all active customers ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "active_accounts": {
        "$sum": 1
      },
      "total_balance_inr": {
        "$sum": "$balance_inr"
      },
      "branches": {
        "$addToSet": "$branch_id"
      }
    }
  },
  {
    "$addFields": {
      "branch_count": {
        "$size": "$branches"
      }
    }
  },
  {
    "$group": {
      "_id": null,
      "customers": {
        "$sum": 1
      },
      "balance_inr": {
        "$sum": "$total_balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "customers": 1,
      "balance_inr": {
        "$round": [
          "$balance_inr",
          2
        ]
      }
    }
  }
]).toArray());

// P2C. Denominator for the average is customers, not accounts.
print('--- P2C segments by number of active accounts ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "active_accounts": {
        "$sum": 1
      },
      "total_balance_inr": {
        "$sum": "$balance_inr"
      },
      "branches": {
        "$addToSet": "$branch_id"
      }
    }
  },
  {
    "$addFields": {
      "branch_count": {
        "$size": "$branches"
      }
    }
  },
  {
    "$addFields": {
      "segment": {
        "$cond": [
          {
            "$gte": [
              "$active_accounts",
              3
            ]
          },
          "3+ accounts",
          {
            "$cond": [
              {
                "$eq": [
                  "$active_accounts",
                  2
                ]
              },
              "2 accounts",
              "1 account"
            ]
          }
        ]
      }
    }
  },
  {
    "$group": {
      "_id": "$segment",
      "customers": {
        "$sum": 1
      },
      "balance_inr": {
        "$sum": "$total_balance_inr"
      },
      "avg_balance_per_customer_inr": {
        "$avg": "$total_balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "segment": "$_id",
      "customers": 1,
      "balance_inr": {
        "$round": [
          "$balance_inr",
          2
        ]
      },
      "avg_balance_per_customer_inr": {
        "$round": [
          "$avg_balance_per_customer_inr",
          2
        ]
      }
    }
  },
  {
    "$sort": {
      "segment": 1
    }
  }
]).toArray());

// P2D.
print('--- P2D customers with active accounts in 2+ branches ---');
printjson(db.accounts_clean.aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "active_accounts": {
        "$sum": 1
      },
      "total_balance_inr": {
        "$sum": "$balance_inr"
      },
      "branches": {
        "$addToSet": "$branch_id"
      }
    }
  },
  {
    "$addFields": {
      "branch_count": {
        "$size": "$branches"
      }
    }
  },
  {
    "$match": {
      "branch_count": {
        "$gte": 2
      }
    }
  },
  {
    "$group": {
      "_id": null,
      "customers": {
        "$sum": 1
      },
      "balance_inr": {
        "$sum": "$total_balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "customers": 1,
      "balance_inr": {
        "$round": [
          "$balance_inr",
          2
        ]
      }
    }
  }
]).toArray());

