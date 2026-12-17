printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Loans").aggregate([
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
    "$group": {
      "_id": "$branch_id",
      "branch": {
        "$first": "$ref.branch_name"
      },
      "loans": {
        "$sum": 1
      },
      "reviews": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$loan_status",
                "under_review"
              ]
            },
            1,
            0
          ]
        }
      }
    }
  },
  {
    "$sort": {
      "reviews": -1,
      "_id": 1
    }
  }
]).toArray())
