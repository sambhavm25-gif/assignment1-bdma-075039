# Assignment 2 – Banking Account Analytics: Dormant Money and Customer Concentration

This project analyses a bank-account dataset (1,200 accounts, 10 branches) using MongoDB aggregation pipelines to answer two business problems.

**Student:** Sambhav Mittal · **Roll no.:** 075039

> \*\*AI-use disclosure:\*\* Claude (Anthropic) was used to help draft the queries and write-up. I reviewed the work and can explain every query and result.

## Project contents

* `dataset/` – original `accounts\_original.json` and `accounts\_cleaned.json` (dates as real dates, one added flag field)
* `queries/` – mongosh scripts: validation, cleaning, Problem 1, Problem 2
* `documentation/` – dataset description, data dictionary, cleaning and validation log, business analysis
* `output/` – query results (CSV and JSON), charts, and the place for your Compass screenshots
* `verify/` – Python source the scripts were generated from, plus the supplementary statistics check

## Business problems

1. **Dormant and closed-account money** – which branches and accounts should Operations work on first?
2. **Customer concentration and fragmentation** – which customers should get dedicated relationship-manager coverage?

## How to run

```bash
cp .env.example .env                 # add your Atlas URI (never commit .env)
export $(cat .env | xargs)
# skip the import if Banking\_Analytics.Account already holds the 1,200 accounts
mongoimport --uri "$MONGODB\_URI" --db Banking\_Analytics --collection Account --jsonArray --file dataset/accounts\_original.json
mongosh "$MONGODB\_URI" --file queries/01\_validation.js
mongosh "$MONGODB\_URI" --file queries/02\_cleaning.js
mongosh "$MONGODB\_URI" --file queries/03\_problem1\_dormant\_and\_closed.js
mongosh "$MONGODB\_URI" --file queries/04\_problem2\_customer\_concentration.js
```

Run the scripts in order: scripts 03 and 04 read the cleaned collection `Account\_clean` that script 02 creates. Full findings are in `documentation/Business\_Analysis.md`.

