# Independent controls

[MongoDB output](mongo.json) · [Reference run](reference.json) · [Cleaning log](audit.json) · [Independent Python calculations](validate.py)

The pipelines ran on a separate local MongoDB instance. The Python scan reconstructs each chart grouping and the joint signal sets independently. The dashboard also compares fresh output with the reference snapshot. Do not run with Python optimisation enabled because verification uses assertions.

| Check | Expected |
|---|---|
| Accounts | 1,090 active + 76 dormant + 34 closed = 1,200 |
| Balance exceptions | 110 rows, INR 19,703,516.15 |
| KYC | 888 verified + 88 pending + 24 rejected = 1,000 |
| Tenure | 72 + 335 + 593 = 1,000 |
| Loans | 207 active + 68 closed + 25 under review = 300 |
| Attempts | 9,443 successful + 381 failed + 174 pending = 9,998 |
| ATM | 656 successful withdrawals, INR 24,643,671.26 over 365 days |
| Group | 58 two-signal pairs + 2 three-signal pairs = 60 pairs across 53 people |

Three signals would select only two pairs, one each in Karol Bagh and Jaipur Central. This would miss all two-team cases. Two is the minimum for a genuinely joint review. Nine cases at each pilot office measure workload, not customer risk or a rate.
