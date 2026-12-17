// Run after project/run.js in mongosh.
printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Customers").aggregate([
  {
    "$set": {
      "stage": {
        "$cond": [
          {
            "$gt": [
              "$customer_since",
              "2025-12-13"
            ]
          },
          "new",
          {
            "$cond": [
              {
                "$gt": [
                  "$customer_since",
                  "2021-12-13"
                ]
              },
              "established",
              "long"
            ]
          }
        ]
      }
    }
  },
  {
    "$group": {
      "_id": "$city",
      "new": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$stage",
                "new"
              ]
            },
            1,
            0
          ]
        }
      },
      "established": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$stage",
                "established"
              ]
            },
            1,
            0
          ]
        }
      },
      "long": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$stage",
                "long"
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
      "new": -1,
      "_id": 1
    }
  }
]).toArray())
