// Run after project/run.js in mongosh.
printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Accounts").aggregate([
  {
    "$match": {
      "account_status": "active"
    }
  },
  {
    "$group": {
      "_id": "$customer_id",
      "accounts": {
        "$sum": 1
      },
      "offices": {
        "$addToSet": "$branch_id"
      },
      "paise": {
        "$sum": {
          "$round": [
            {
              "$multiply": [
                "$balance_inr",
                100
              ]
            },
            0
          ]
        }
      }
    }
  },
  {
    "$project": {
      "INR": {
        "$divide": [
          "$paise",
          100
        ]
      },
      "branches": {
        "$size": "$offices"
      },
      "accounts": 1
    }
  },
  {
    "$sort": {
      "INR": -1,
      "_id": 1
    }
  }
]).toArray())
