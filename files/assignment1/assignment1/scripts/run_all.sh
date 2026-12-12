#!/usr/bin/env bash
# run_all.sh - reproduce everything: data -> load -> validate -> clean -> validate -> constraints -> queries -> proof -> docs.
# Needs: python3, mongosh, mongoimport/mongoexport (MongoDB Database Tools), and MONGODB_URI (see ../.env.example).
set -euo pipefail
cd "$(dirname "$0")"
if [ -f ../.env ]; then set -a; . ../.env; set +a; fi
: "${MONGODB_URI:?Set MONGODB_URI (copy .env.example to .env)}"
DB="${DB_NAME:-bdma_a1}"
mkdir -p ../outputs ../data/clean

echo "== 0. generate the (deterministic) synthetic raw data";      python3 generate_raw_data.py
echo "== 1. load raw data into MongoDB";                           ./01_load_raw.sh 2>&1 | tee ../outputs/01_load_raw.txt | tail -3
echo "== 2. validate RAW";   TARGET=raw   mongosh "$MONGODB_URI" --quiet --file 02_validate.js | tee ../outputs/02_validate_raw.txt
echo "== 3. clean";                                                mongosh "$MONGODB_URI" --quiet --file 03_clean.js        | tee ../outputs/03_clean.txt
echo "== 4. validate CLEAN"; TARGET=clean mongosh "$MONGODB_URI" --quiet --file 02_validate.js | tee ../outputs/02_validate_clean.txt
echo "== 5. validators, indexes, CRUD demo";                       mongosh "$MONGODB_URI" --quiet --file 04_validators_indexes_crud.js | tee ../outputs/04_validators_indexes_crud.txt
echo "== 6. queries";                                              mongosh "$MONGODB_URI" --quiet --file 05_queries.js      > ../outputs/05_queries.txt
for c in customers products orders orders_quarantine; do
  mongoexport --uri "$MONGODB_URI" --db "$DB" --collection "$c" --jsonArray --sort '{_id:1}' --out "../data/clean/$c.json" 2>&1 | tail -1
done
echo "== 7. verify against ground truth";  python3 verify_against_ground_truth.py | tee ../outputs/verify_against_ground_truth.txt
echo "== 8. build the markdown evidence";  python3 build_docs.py
echo "Done."
