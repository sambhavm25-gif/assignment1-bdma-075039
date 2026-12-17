// Run after project/run.js in mongosh.
printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Transactions").aggregate([
  {
    "$group": {
      "_id": "$channel",
      "attempts": {
        "$sum": 1
      },
      "failed": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$status",
                "failed"
              ]
            },
            1,
            0
          ]
        }
      },
      "pending": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$status",
                "pending"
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
    "$set": {
      "failurePct": {
        "$multiply": [
          100,
          {
            "$divide": [
              "$failed",
              "$attempts"
            ]
          }
        ]
      }
    }
  },
  {
    "$sort": {
      "failurePct": -1,
      "_id": 1
    }
  }
]).toArray())
