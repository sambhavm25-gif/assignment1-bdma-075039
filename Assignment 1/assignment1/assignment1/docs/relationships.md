# Entities, identifiers and relationships

## Entities and identifiers

| Entity | Collection | Primary key | Natural / business key | Links to |
|---|---|---|---|---|
| Customer | `customers` | `_id` = `C0001`… | `email` (unique when present) | — |
| Product | `products` | `_id` = `P001`… | `title` + `author` | — |
| Order | `orders` | `_id` = `O00001`… | (`customer_id`, `order_date`, items, amount) — used to find double-submissions | `customer_id` → customers |
| Order line | *embedded in* `orders.items[]` | position in the array | `product_id` within an order | `product_id` → products |
| Payment | *embedded in* `orders.payment` | — (1:1 with the order) | — | — |

## Relationship diagram

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : "places  (orders.customer_id -> customers._id)"
    ORDERS ||--|{ ORDER_LINE : "EMBEDS items[]"
    ORDERS ||--|| PAYMENT : "EMBEDS payment{}"
    PRODUCTS ||--o{ ORDER_LINE : "referenced by items[].product_id"
    CUSTOMERS {
        string _id PK
        string name
        string email
        string city
        date joined_on
        string segment
    }
    PRODUCTS {
        string _id PK
        string title
        string author
        string category
        int price_inr
        int stock
    }
    ORDERS {
        string _id PK
        string customer_id FK
        date order_date
        string status
        string ship_city
    }
    ORDER_LINE {
        string product_id FK
        int qty
        int unit_price
    }
    PAYMENT {
        string method
        int discount_inr
        int amount_inr
    }
```

Plain-text version of the same picture (solid box = its own collection, dashed = embedded):

```
 customers 1 ────────< orders >──────── (embedded) items[ product_id, qty, unit_price ] >──────── 1 products
  _id (PK)             _id (PK)                                                 \
  email, city,         customer_id (FK -> customers._id)                         `── product_id (FK -> products._id)
  segment, joined_on   order_date, status, ship_city
                       payment{ method, discount_inr, amount_inr }   (embedded, 1:1)

 customers  M ── N  products   is realised THROUGH the order lines (an order links one customer to several products).
```

| Relationship | Cardinality | Implemented as | Why this way |
|---|---|---|---|
| Customer → Orders | 1 : many (0–19 orders per customer in this data, unbounded in principle) | **Reference** — `orders.customer_id` | A customer lives longer than any order and gets more of them over time; embedding orders in the customer would make that document grow without bound (16 MB limit), make "all orders in November" awkward, and duplicate nothing useful. City and segment change independently of orders, so they stay in one place. |
| Order → Order lines | 1 : many (1–4 here; validator caps at 20) | **Embedded** array `items[]` | Lines have no life outside their order, are always read with it, are written once, and the count is small and bounded. One document = one atomic write and one read to show an order. |
| Order → Payment | 1 : 1 | **Embedded** sub-document `payment{}` | Same lifecycle as the order, always read with it. |
| Product → Order lines | 1 : many (a best-seller appears on hundreds of lines) | **Reference** — `items[].product_id` | The catalogue is shared and edited independently (title, stock, category). Copying whole product documents into every line would create update anomalies. |
| (Customer ↔ Product) | many : many | Through the order lines | Typical "who bought what" queries traverse `orders`. |

## The one deliberate copy: `items[].unit_price`
The line stores the price **at order time** rather than looking it up in `products.price_inr`. A catalogue price change must not rewrite history (revenue reports would change retroactively). This is controlled duplication: it is the only product attribute copied into the order. It also served as independent evidence when two catalogue prices were corrupted (see the cleaning log).

## Alternatives considered
* **Orders embedded in customers.** Rejected: unbounded array growth, hard to query across customers by date, whole-customer rewrites on every new order.
* **Order lines in their own collection.** Rejected for this scale: it would turn every "show order" into a join with no offsetting benefit; lines are never queried without their order. (A line-level collection becomes attractive only if lines were huge in number or updated independently.)
* **Embedding full product details in each line.** Rejected: duplicates titles/categories thousands of times and makes a catalogue fix touch many orders.

## Referential integrity in MongoDB
MongoDB does not enforce foreign keys. This project enforces them **by process**: the cleaning step quarantines orders with broken references, and queries Q21–Q22 in `queries_and_results.md` (`$lookup` anti-joins) prove the clean data has none. New data is protected by the `$jsonSchema` validators (shape, types, allowed values) — but a reference to a non-existent customer would still need an application-level check.

## Sample documents (clean)

One document from each collection, as returned by `findOne` (dates are BSON dates, printed here as ISO strings). The order shows the embedded `items[]` and `payment{}` next to the referenced `customer_id`.

**customers**
```json
{
  "_id": "C0001",
  "name": "Arjun Das",
  "email": "arjun.das37@example.com",
  "city": "Ahmedabad",
  "joined_on": "2023-07-23T00:00:00.000Z",
  "segment": "Premium"
}
```
**products**
```json
{
  "_id": "P001",
  "title": "The Golden Harvest",
  "author": "Riya Mehta",
  "category": "Academic",
  "price_inr": 1139,
  "stock": 55
}
```
**orders**
```json
{
  "_id": "O00001",
  "customer_id": "C0155",
  "order_date": "2025-05-18T00:00:00.000Z",
  "status": "Delivered",
  "ship_city": "Lucknow",
  "items": [
    {
      "product_id": "P003",
      "qty": 1,
      "unit_price": 579
    }
  ],
  "payment": {
    "method": "COD",
    "discount_inr": 52,
    "amount_inr": 527
  }
}
```
