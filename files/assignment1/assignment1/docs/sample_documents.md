# Sample documents — raw vs. clean

Examples picked from the real raw and cleaned data (`data/raw/*.json`, `data/clean/*.json`). Dates in the clean exports appear in MongoDB extended JSON (`{"$date": ...}`); in the database they are real BSON dates.

For the clean *shape* of one document in each collection see queries Q1-Q3 in `queries_and_results.md`.

### Customer with a city spelling variant (and a text date)
*city variant -> canonical city; text date -> BSON date*

**Raw**
```json
{
  "_id": "C0008",
  "name": "Diya Singh",
  "email": "diya.singh15@example.com",
  "city": "BENGALURU",
  "joined_on": "27/11/2023",
  "segment": "Regular"
}
```
**Clean**
```json
{
  "_id": "C0008",
  "name": "Diya Singh",
  "email": "diya.singh15@example.com",
  "city": "Bengaluru",
  "joined_on": {
    "$date": "2023-11-27T00:00:00Z"
  },
  "segment": "Regular"
}
```

### Duplicate customer (same person, two ids)
*The copy has a different `_id` and an upper-case / space-padded e-mail. After normalisation both e-mails are identical, so the copy is merged into the lower id and its orders re-pointed.*

**Raw — the original**
```json
{
  "_id": "C0075",
  "name": "Neha Sharma",
  "email": "neha.sharma69@example.com",
  "city": "Pune",
  "joined_on": "02/02/2025",
  "segment": "PREMIUM"
}
```
**Raw — the copy**
```json
{
  "_id": "C0301",
  "name": "Neha Sharma",
  "email": " NEHA.SHARMA69@EXAMPLE.COM",
  "city": "Pune",
  "joined_on": "2025-02-02",
  "segment": "Premium"
}
```
**Clean — the survivor** (the copy no longer exists: `False`)
```json
{
  "_id": "C0075",
  "name": "Neha Sharma",
  "email": "neha.sharma69@example.com",
  "city": "Pune",
  "joined_on": {
    "$date": "2025-02-02T00:00:00Z"
  },
  "segment": "Premium"
}
```

### Product with a negative price
*price restored from the order-line snapshots, and flagged*

**Raw**
```json
{
  "_id": "P011",
  "title": "The Broken Echo",
  "author": "Ishita Gupta",
  "category": "Fiction",
  "price_inr": -559,
  "stock": 130
}
```
**Clean**
```json
{
  "_id": "P011",
  "title": "The Broken Echo",
  "author": "Ishita Gupta",
  "category": "Fiction",
  "price_inr": 559,
  "stock": 130,
  "dq_flags": [
    "price_restored_from_order_snapshots"
  ]
}
```

### Product with the price stored as text
*text price -> int (and category -> canonical spelling where it was a variant)*

**Raw**
```json
{
  "_id": "P006",
  "title": "The Glass Thread",
  "author": "Ishita Menon",
  "category": "Self-Help",
  "price_inr": "559.00",
  "stock": 176
}
```
**Clean**
```json
{
  "_id": "P006",
  "title": "The Glass Thread",
  "author": "Ishita Menon",
  "category": "Self-Help",
  "price_inr": 559,
  "stock": 176
}
```

### Order with a wrong payment amount (O00101)
*amount_inr recomputed from the lines; flagged; dates/status/method also normalised*

**Raw**
```json
{
  "_id": "O00101",
  "customer_id": "C0023",
  "order_date": "2025-07-03",
  "status": "Delivered",
  "ship_city": "Bengaluru",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "Debit Card",
    "discount_inr": 0,
    "amount_inr": 5590
  }
}
```
**Clean**
```json
{
  "_id": "O00101",
  "customer_id": "C0023",
  "order_date": {
    "$date": "2025-07-03T00:00:00Z"
  },
  "status": "Delivered",
  "ship_city": "Bengaluru",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "Debit Card",
    "discount_inr": 0,
    "amount_inr": 559
  },
  "dq_flags": [
    "amount_recomputed"
  ]
}
```

### Order dated in the year 2062 (O00353)
*transposed-digit year corrected; flagged*

**Raw**
```json
{
  "_id": "O00353",
  "customer_id": "C0218",
  "order_date": "2062-10-16",
  "status": "Delivered",
  "ship_city": "Ahmedabad",
  "items": [
    {
      "product_id": "P018",
      "qty": 3,
      "unit_price": 279
    },
    {
      "product_id": "P005",
      "qty": 2,
      "unit_price": 379
    }
  ],
  "payment": {
    "method": "UPI",
    "discount_inr": 0,
    "amount_inr": 1595
  }
}
```
**Clean**
```json
{
  "_id": "O00353",
  "customer_id": "C0218",
  "order_date": {
    "$date": "2026-10-16T00:00:00Z"
  },
  "status": "Delivered",
  "ship_city": "Ahmedabad",
  "items": [
    {
      "product_id": "P018",
      "qty": 3,
      "unit_price": 279
    },
    {
      "product_id": "P005",
      "qty": 2,
      "unit_price": 379
    }
  ],
  "payment": {
    "method": "UPI",
    "discount_inr": 0,
    "amount_inr": 1595
  },
  "dq_flags": [
    "order_date_year_corrected"
  ]
}
```

### Order with no ship_city (O00104)
*imputed from the customer's city; flagged*

**Raw**
```json
{
  "_id": "O00104",
  "customer_id": "C0274",
  "order_date": "2026-09-02",
  "status": "Delivered",
  "ship_city": null,
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "COD",
    "discount_inr": 0,
    "amount_inr": 559
  }
}
```
**Clean**
```json
{
  "_id": "O00104",
  "customer_id": "C0274",
  "order_date": {
    "$date": "2026-09-02T00:00:00Z"
  },
  "status": "Delivered",
  "ship_city": "Mumbai",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    }
  ],
  "payment": {
    "method": "COD",
    "discount_inr": 0,
    "amount_inr": 559
  },
  "dq_flags": [
    "ship_city_imputed_from_customer_city"
  ]
}
```

### Order whose quantity is text (O00006)
*qty -> int*

**Raw**
```json
{
  "_id": "O00006",
  "customer_id": "C0093",
  "order_date": "2025-12-31",
  "status": "Cancelled",
  "ship_city": "Jaipur",
  "items": [
    {
      "product_id": "P006",
      "qty": "1",
      "unit_price": 559
    },
    {
      "product_id": "P010",
      "qty": 1,
      "unit_price": 739
    }
  ],
  "payment": {
    "method": "Credit Card",
    "discount_inr": 169,
    "amount_inr": 1129
  }
}
```
**Clean**
```json
{
  "_id": "O00006",
  "customer_id": "C0093",
  "order_date": {
    "$date": "2025-12-31T00:00:00Z"
  },
  "status": "Cancelled",
  "ship_city": "Jaipur",
  "items": [
    {
      "product_id": "P006",
      "qty": 1,
      "unit_price": 559
    },
    {
      "product_id": "P010",
      "qty": 1,
      "unit_price": 739
    }
  ],
  "payment": {
    "method": "Credit Card",
    "discount_inr": 169,
    "amount_inr": 1129
  }
}
```

### Order pointing at a customer that does not exist (O00133)
*cannot be repaired -> moved to `orders_quarantine` with its reason*

**Raw**
```json
{
  "_id": "O00133",
  "customer_id": "C0799",
  "order_date": "2026-11-24",
  "status": "Delivered",
  "ship_city": "Hyderabad",
  "items": [
    {
      "product_id": "P031",
      "qty": 1,
      "unit_price": 219
    },
    {
      "product_id": "P013",
      "qty": 1,
      "unit_price": 379
    }
  ],
  "payment": {
    "method": "UPI",
    "discount_inr": 66,
    "amount_inr": 532
  }
}
```
**Clean**
```json
{
  "_id": "O00133",
  "customer_id": "C0799",
  "order_date": {
    "$date": "2026-11-24T00:00:00Z"
  },
  "status": "Delivered",
  "ship_city": "Hyderabad",
  "items": [
    {
      "product_id": "P031",
      "qty": 1,
      "unit_price": 219
    },
    {
      "product_id": "P013",
      "qty": 1,
      "unit_price": 379
    }
  ],
  "payment": {
    "method": "UPI",
    "discount_inr": 66,
    "amount_inr": 532
  },
  "quarantine_reasons": [
    "orphan_customer_ref"
  ]
}
```
