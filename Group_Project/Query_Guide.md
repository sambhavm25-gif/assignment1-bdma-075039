# MongoDB query order

From the project folder, run [run.js](run.js) in mongosh to populate Banking_Team_075025 and execute [all pipelines](pipelines.json). Use [the individual scripts](queries/) to rerun any one decision against the same database.

1. A1 and queue filter non-active accounts before ranking. A2 groups active accounts by holder before computing branch diversity.
2. B1 counts active accounts per branch using a lookup and a filtered array. L1 looks up the branch name for every loan then counts reviews conditionally to retain offices with no reviews. L2 groups by start year before division.
3. C1 counts both KYC categories before calculating the percentage. C2 derives mutually exclusive tenure labels before grouping.
4. T1 preserves all channel attempts until computing failed shares. T2 filters successful ATM withdrawals, groups by month, computes actual calendar days and normalises paise to INR per day.
5. pairs and G1 combine four independent signal streams using $unionWith. Add distinct signals per branch–customer pair with $addToSet. Require a second element, then group by branch and join the office name. This avoids multiplying transactions by loans. Only G1 depends on all five collections.

All reported rates have adequate descriptive volume for the declared rule in the report. The supplied dataset passes each rule. Reapply the floors before ranking a changed dataset.