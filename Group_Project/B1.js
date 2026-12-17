printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Branches").aggregate([
  {
    "$lookup": {
      "from": "Accounts",
      "localField": "branch_id",
      "foreignField": "branch_id",
      "as": "accounts"
    }
  },
  {
    "$project": {
      "_id": "$branch_id",
      "branch": "$branch_name",
      "active": {
        "$size": {
          "$filter": {
            "input": "$accounts",
            "as": "a",
            "cond": {
              "$eq": [
                "$$a.account_status",
                "active"
              ]
            }
          }
        }
      }
    }
  },
  {
    "$sort": {
      "active": -1,
      "_id": 1
    }
  }
]).toArray())
