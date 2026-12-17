// Run after project/run.js in mongosh.
printjson(db.getSiblingDB("Banking_Team_075025").getCollection("Transactions").aggregate([
  {
    "$match": {
      "channel": "ATM",
      "transaction_type": "withdrawal",
      "status": "success"
    }
  },
  {
    "$group": {
      "_id": {
        "$substrBytes": [
          "$transaction_date",
          0,
          7
        ]
      },
      "withdrawals": {
        "$sum": 1
      },
      "paise": {
        "$sum": {
          "$toLong": {
            "$round": [
              {
                "$multiply": [
                  "$amount_inr",
                  100
                ]
              },
              0
            ]
          }
        }
      }
    }
  },
  {
    "$set": {
      "start": {
        "$dateFromString": {
          "dateString": {
            "$concat": [
              "$_id",
              "-01"
            ]
          }
        }
      }
    }
  },
  {
    "$set": {
      "days": {
        "$dateDiff": {
          "startDate": "$start",
          "endDate": {
            "$dateAdd": {
              "startDate": "$start",
              "unit": "month",
              "amount": 1
            }
          },
          "unit": "day"
        }
      }
    }
  },
  {
    "$project": {
      "withdrawals": 1,
      "days": 1,
      "paise": 1,
      "dailyINR": {
        "$divide": [
          "$paise",
          {
            "$multiply": [
              100,
              "$days"
            ]
          }
        ]
      }
    }
  },
  {
    "$sort": {
      "dailyINR": -1,
      "_id": 1
    }
  }
]).toArray())
