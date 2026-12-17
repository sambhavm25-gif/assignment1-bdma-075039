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
    "$group": {
      "_id": "$branch_id",
      "accounts": {
        "$sum": 1
      },
      "closed": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$account_status",
                "closed"
              ]
            },
            1,
            0
          ]
        }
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
    "$set": {
      "INR": {
        "$divide": [
          "$paise",
          100
        ]
      }
    }
  },
  {
    "$sort": {
      "paise": -1,
      "_id": 1
    }
  }
]).toArray())
