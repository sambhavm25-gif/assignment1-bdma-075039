// Run after project/run.js in mongosh.
printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Accounts").aggregate([
  {
    "$match": {
      "account_status": {
        "$in": [
          "closed",
          "dormant"
        ]
      }
    }
  },
  {
    "$project": {
      "_id": 0,
      "customer_id": 1,
      "branch_id": 1,
      "signal": {
        "$literal": "balance"
      }
    }
  },
  {
    "$unionWith": {
      "coll": "Loans",
      "pipeline": [
        {
          "$match": {
            "loan_status": "under_review"
          }
        },
        {
          "$project": {
            "_id": 0,
            "customer_id": 1,
            "branch_id": 1,
            "signal": {
              "$literal": "review"
            }
          }
        }
      ]
    }
  },
  {
    "$unionWith": {
      "coll": "Transactions",
      "pipeline": [
        {
          "$match": {
            "status": "failed"
          }
        },
        {
          "$lookup": {
            "from": "Accounts",
            "localField": "account_id",
            "foreignField": "account_id",
            "as": "ref"
          }
        },
        {
          "$unwind": "$ref"
        },
        {
          "$match": {
            "$expr": {
              "$gte": [
                "$transaction_date",
                "$ref.opened_date"
              ]
            }
          }
        },
        {
          "$set": {
            "customer_id": "$ref.customer_id",
            "branch_id": "$ref.branch_id"
          }
        },
        {
          "$lookup": {
            "from": "Customers",
            "localField": "customer_id",
            "foreignField": "customer_id",
            "as": "ref"
          }
        },
        {
          "$unwind": "$ref"
        },
        {
          "$match": {
            "$expr": {
              "$gte": [
                "$transaction_date",
                "$ref.customer_since"
              ]
            }
          }
        },
        {
          "$project": {
            "_id": 0,
            "customer_id": 1,
            "branch_id": 1,
            "signal": {
              "$literal": "failure"
            }
          }
        }
      ]
    }
  },
  {
    "$unionWith": {
      "coll": "Accounts",
      "pipeline": [
        {
          "$lookup": {
            "from": "Customers",
            "localField": "customer_id",
            "foreignField": "customer_id",
            "as": "ref"
          }
        },
        {
          "$unwind": "$ref"
        },
        {
          "$match": {
            "ref.kyc_status": {
              "$ne": "verified"
            }
          }
        },
        {
          "$project": {
            "_id": 0,
            "customer_id": 1,
            "branch_id": 1,
            "signal": {
              "$literal": "KYC"
            }
          }
        }
      ]
    }
  },
  {
    "$group": {
      "_id": {
        "branch": "$branch_id",
        "customer": "$customer_id"
      },
      "signals": {
        "$addToSet": "$signal"
      }
    }
  },
  {
    "$match": {
      "signals.1": {
        "$exists": true
      }
    }
  },
  {
    "$group": {
      "_id": "$_id.branch",
      "cases": {
        "$sum": 1
      }
    }
  },
  {
    "$set": {
      "branch_id": "$_id"
    }
  },
  {
    "$lookup": {
      "from": "Branches",
      "localField": "branch_id",
      "foreignField": "branch_id",
      "as": "ref"
    }
  },
  {
    "$unwind": "$ref"
  },
  {
    "$project": {
      "branch": "$ref.branch_name",
      "cases": 1
    }
  },
  {
    "$sort": {
      "cases": -1,
      "_id": 1
    }
  }
]).toArray())
