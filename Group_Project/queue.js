db.getSiblingDB("Banking_Analytics").Accounts.aggregate([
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
]).toArray()