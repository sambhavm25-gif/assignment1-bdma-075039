// Run with:  mongosh "$MONGODB_URI" --file scripts/01_validate_and_clean.js
// Database: bdma_a2   Collections: accounts (raw), accounts_clean (validated)
use('bdma_a2');

// Import first (shell, not mongosh):
//   mongoimport --uri "$MONGODB_URI" --db bdma_a2 --collection accounts --jsonArray --file data/accounts.json

print('V1_total_documents:', db.accounts.countDocuments({}));

print('V2_duplicate_account_id:'); printjson(db.accounts.aggregate([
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

print('V3_missing_or_null_fields:', db.accounts.countDocuments({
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

print('V4_bad_id_format:', db.accounts.countDocuments({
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

print('V5_invalid_category:', db.accounts.countDocuments({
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

print('V6_balance_not_numeric_or_negative:', db.accounts.countDocuments({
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

print('V7_bad_date_format:', db.accounts.countDocuments({
  "opened_date": {
    "$not": {
      "$regex": "^(20[0-2][0-9])-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$"
    }
  }
}));

print('V8_opened_after_2026_12_13:', db.accounts.countDocuments({
  "opened_date": {
    "$gt": "2026-12-13"
  }
}));

print('V9_closed_with_nonzero_balance:', db.accounts.countDocuments({
  "account_status": "closed",
  "balance_inr": {
    "$gt": 0
  }
}));

print('V10_date_and_balance_range:'); printjson(db.accounts.aggregate([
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

// CLEAN: no record is dropped (every check above is 0 except V9). Dates become real Date values and
// V9 records are FLAGGED, not deleted, because the balance may be genuine and needs investigation.
db.accounts.aggregate([
  { $addFields: {
      opened_date: { $dateFromString: { dateString: "$opened_date", format: "%Y-%m-%d" } },
      closed_nonzero_balance: { $and: [ { $eq: ["$account_status", "closed"] }, { $gt: ["$balance_inr", 0] } ] } } },
  { $out: "accounts_clean" }
]);

// AFTER-CLEANING CHECKS
print('clean count:', db.accounts_clean.countDocuments({}));
print('dates stored as Date:', db.accounts_clean.countDocuments({ opened_date: { $type: "date" } }));
print('flagged closed_nonzero_balance:', db.accounts_clean.countDocuments({ closed_nonzero_balance: true }));
print('total balance (raw vs clean):');
printjson(db.accounts.aggregate([{ $group: { _id: null, t: { $sum: "$balance_inr" } } }]).toArray());
printjson(db.accounts_clean.aggregate([{ $group: { _id: null, t: { $sum: "$balance_inr" } } }]).toArray());
db.accounts_clean.createIndex({ account_status: 1, branch_id: 1 });
db.accounts_clean.createIndex({ customer_id: 1 });
