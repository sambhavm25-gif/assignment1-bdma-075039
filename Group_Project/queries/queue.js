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
      "account_id": 1,
      "branch_id": 1,
      "balance_inr": 1,
      "account_status": 1
    }
  },
  {
    "$sort": {
      "balance_inr": -1,
      "account_id": 1
    }
  }
]).toArray())
