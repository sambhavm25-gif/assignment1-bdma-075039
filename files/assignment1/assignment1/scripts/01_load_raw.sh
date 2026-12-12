#!/usr/bin/env bash
# 01_load_raw.sh - load the RAW json files into MongoDB as raw_customers / raw_products / raw_orders.
# MONGODB_URI must NOT contain a database name (the database is passed with --db).
#   local : export MONGODB_URI="mongodb://127.0.0.1:27017"
#   Atlas : export MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/"   (keep it in .env, never commit it)
set -euo pipefail
cd "$(dirname "$0")/.."
: "${MONGODB_URI:?Set MONGODB_URI (see .env.example)}"
DB="${DB_NAME:-bdma_a1}"

for c in customers products orders; do
  mongoimport --uri "$MONGODB_URI" --db "$DB" --collection "raw_$c" \
              --drop --jsonArray --file "data/raw/$c.json"
done
