db.getSiblingDB("Banking_Analytics").Customers.aggregate([
  {
    "$group": {
      "_id": "$city",
      "customers": {
        "$sum": 1
      },
      "pending": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$kyc_status",
                "pending"
              ]
            },
            1,
            0
          ]
        }
      },
      "rejected": {
        "$sum": {
          "$cond": [
            {
              "$eq": [
                "$kyc_status",
                "rejected"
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
      "cases": {
        "$add": [
          "$pending",
          "$rejected"
        ]
      }
    }
  },
  {
    "$set": {
      "pct": {
        "$round": [
          {
            "$multiply": [
              100,
              {
                "$divide": [
                  "$cases",
                  "$customers"
                ]
              }
            ]
          },
          2
        ]
      }
    }
  },
  {
    "$sort": {
      "cases": -1,
      "_id": 1
    }
  }
]).toArray()