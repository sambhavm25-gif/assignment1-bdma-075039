#!/usr/bin/env bash
# Load the three raw JSON files into MongoDB as raw_customers / raw_products / raw_orders.
# MONGODB_URI comes from .env (see .env.example) and must NOT contain a database name.
set -euo pipefail
cd "$(dirname "$0")"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
: "${MONGODB_URI:?Set MONGODB_URI in .env}"
DB="${DB_NAME:-bdma_a1}"
for c in customers products orders; do
  mongoimport --uri "$MONGODB_URI" --db "$DB" --collection "raw_$c" --drop --jsonArray --file "data/$c.json"
done
