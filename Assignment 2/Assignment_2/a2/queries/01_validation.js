// Run: mongosh "$MONGODB_URI" --file queries/01_validation.js
// Edit names if yours differ. RAW = original import, CLEAN = cleaned collection.
const DBNAME='Banking_Analytics', RAW='Account', CLEAN='Account_clean';
db = db.getSiblingDB(DBNAME);

print('V1_total_documents:', db.getCollection(RAW).countDocuments({}));

print('V2_duplicate_account_id:'); printjson(db.getCollection(RAW).aggregate([
  {
    "$group": {
      "_id": "$account_id",
      "n": {
        "$sum": 1
      }
    }
  },
  {
    "$match": {
      "n": {
        "$gt": 1
      }
    }
  },
  {
    "$count": "duplicate_ids"
  }
]).toArray());

print('V3_missing_or_null_fields:', db.getCollection(RAW).countDocuments({
  "$or": [
    {
      "account_id": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "customer_id": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "branch_id": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "account_type": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "account_status": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "opened_date": {
        "$in": [
          null,
          ""
        ]
      }
    },
    {
      "balance_inr": {
        "$in": [
          null,
          ""
        ]
      }
    }
  ]
}));

print('V4_bad_id_format:', db.getCollection(RAW).countDocuments({
  "$or": [
    {
      "account_id": {
        "$not": {
          "$regex": "^A[0-9]{6}$"
        }
      }
    },
    {
      "customer_id": {
        "$not": {
          "$regex": "^C[0-9]{5}$"
        }
      }
    },
    {
      "branch_id": {
        "$not": {
          "$regex": "^BR[0-9]{3}$"
        }
      }
    }
  ]
}));

print('V5_invalid_category:', db.getCollection(RAW).countDocuments({
  "$or": [
    {
      "account_type": {
        "$nin": [
          "savings",
          "current"
        ]
      }
    },
    {
      "account_status": {
        "$nin": [
          "active",
          "dormant",
          "closed"
        ]
      }
    }
  ]
}));

print('V6_balance_not_numeric_or_negative:', db.getCollection(RAW).countDocuments({
  "$or": [
    {
      "balance_inr": {
        "$not": {
          "$type": "double"
        }
      }
    },
    {
      "balance_inr": {
        "$lt": 0
      }
    }
  ]
}));

print('V7_bad_date_format:', db.getCollection(RAW).countDocuments({
  "opened_date": {
    "$not": {
      "$regex": "^(20[0-2][0-9])-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$"
    }
  }
}));

print('V8_opened_after_2026_12_13:', db.getCollection(RAW).countDocuments({
  "opened_date": {
    "$gt": "2026-12-13"
  }
}));

print('V9_closed_with_nonzero_balance:', db.getCollection(RAW).countDocuments({
  "account_status": "closed",
  "balance_inr": {
    "$gt": 0
  }
}));

print('V10_date_and_balance_range:'); printjson(db.getCollection(RAW).aggregate([
  {
    "$group": {
      "_id": null,
      "first_opened": {
        "$min": "$opened_date"
      },
      "last_opened": {
        "$max": "$opened_date"
      },
      "min_balance": {
        "$min": "$balance_inr"
      },
      "max_balance": {
        "$max": "$balance_inr"
      },
      "total_balance": {
        "$sum": "$balance_inr"
      }
    }
  },
  {
    "$project": {
      "_id": 0
    }
  }
]).toArray());

// V11 / V12 reference integrity (an empty array means no unmatched accounts)
print('V11_accounts_without_customer:'); printjson(db.getCollection(RAW).aggregate([
  { $lookup: { from: "Customers", localField: "customer_id", foreignField: "customer_id", as: "c" } },
  { $match: { c: { $size: 0 } } }, { $count: "n" } ]).toArray());
print('V12_accounts_without_branch:'); printjson(db.getCollection(RAW).aggregate([
  { $lookup: { from: "Branches", localField: "branch_id", foreignField: "branch_id", as: "b" } },
  { $match: { b: { $size: 0 } } }, { $count: "n" } ]).toArray());
