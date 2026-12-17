# Group Project · Banking Analytics

[Dashboard preview](dashboard/) · [MongoDB result screenshots](output/) · [Standalone queries](queries/) · [Documentation](documentation/)

**BDMA Group Project** · [Course brief](https://adityadua.com/BDMA/assignments.html#project) · Synthetic teaching data

**Pilot coordinated reviews in Jaipur Central and Mumbai Fort.** Each has nine qualifying cases. Together they cover 30% of the 60 customer–branch pairs. A separate lending review should start at Pune Camp, which holds seven of 25 loans under review.

[Dashboard file](Dashboard.html) · [Presentation](Banking_Analytics.pptx) · [Business report](report.md) · [Model and quality](Data_Model.md) · [Pipeline instructions](Query_Guide.md) · [Reconciliation](Checks.md) · [Presentation guide](VIVA.md) · [Team register](TEAM.md)

![Joint review dashboard](G1.png)

## Open and reproduce

[Download the interactive dashboard](https://github.com/075025-spe/dbms-075025/raw/refs/heads/main/Group_Project/Dashboard.html) or [browse the chart gallery](Gallery.md).

1. Download the repository and open Group_Project/Dashboard.html in Chrome or Edge. The page includes the verified MongoDB snapshot and needs no network. GitHub's file preview displays HTML source. The [fallback gallery](Gallery.md) provides one screenshot per decision.
2. From the project directory run the commands below with Python 3.11, a running local MongoDB 5.0+ server and mongosh. Python uses only the standard library. The generator recreates the five source files with seed 42. Validation regenerates cleaned files and compares the supplied results with independent calculations. The mongosh step uses a separate database, Banking_Team_075025. The last step rechecks the MongoDB run against the audited reference and rebuilds the HTML. If that database already holds different data, use a fresh local instance. No existing collection is dropped.

~~~sh
python generate.py
python validate.py
mongosh --file run.js
python dashboard.py
~~~

3. To run the Redis pattern, start a local Redis server on port 6379 or run the following with Docker Compose. Skip the first command if Redis is already running.

~~~sh
docker compose up -d
python dashboard.py --redis
~~~

Open [the local dashboard](http://127.0.0.1:8075/) on the demonstration computer. The application validates MongoDB aggregates, writes one 24-hour Redis snapshot and reads it through /snapshot. The header identifies Redis or fallback mode. Restart the script to refresh. Only run against a local development cache. Use Ctrl+C to stop the server. Redis deployment requires separate testing on the presentation machine.

4. Download [Dashboard.html](Dashboard.html) and open the saved file in a browser. The dashboard runs offline. Select a problem to view its chart and source figures. See [all ten screenshots](Gallery.md) if scripts are blocked.

## Team

| Member | Roll number | Area | Problems | Presentation responsibility |
|---|---|---|---|---|
| Harsh Sharma | 075025 | Transactions | T1, T2 | Channel failures and daily ATM cash demand |
| Sambhav Mittal | 075039 | Accounts | A1, A2 | Inactive balances and multi-branch account holders |
| Suyash Raj Sitlani | 075046 | Loans | L1, L2 | Loan review backlog and closure share by cohort |
| Piyush Deswal | 075036 | Customers | C1, C2 | KYC follow-up and new customers |
| Manjeet Kumar | 075031 | Branches | B1 | Branch servicing load |
| Whole group | All five | Branch Priority | G1 | Select branches for a joint review using the two-signal rule |

## Decision index

| ID | Owner | Business question | Query | Chart | Finding |
|---|---|---|---|---|---|
| G1 | Whole group · Branch Priority | Branch Priority · Which branches should pilot a joint review? | [Run](queries/G1.js) | [View](G1.png) | Jaipur Central and Mumbai Fort tie with 9 cases each |
| A1 | Sambhav Mittal 075039 · Accounts | Where should Operations reconcile balances first? | [Run](queries/A1.js) | [View](A1.png) | Jaipur Central holds ₹26.23 lakh across 13 flagged accounts |
| A2 | Sambhav Mittal 075039 · Accounts | Who needs one relationship manager across branches? | [Run](queries/A2.js) | [View](A2.png) | C00335 holds ₹12.70 lakh across five branches |
| L1 | Suyash Raj Sitlani 075046 · Loans | Where is the largest loan review backlog? | [Run](queries/L1.js) | [View](L1.png) | Pune Camp has 7 of the 25 open reviews |
| L2 | Suyash Raj Sitlani 075046 · Loans | Which origination cohort merits a closure audit? | [Run](queries/L2.js) | [View](L2.png) | 22 of 61 loans from 2024 are marked closed |
| C1 | Piyush Deswal 075036 · Customers | Where should KYC follow-ups begin? | [Run](queries/C1.js) | [View](C1.png) | Hyderabad leads by count, Delhi by rate |
| C2 | Piyush Deswal 075036 · Customers | Which city needs the most onboarding support? | [Run](queries/C2.js) | [View](C2.png) | Hyderabad has 16 new customers out of 125 |
| T1 | Harsh Sharma 075025 · Transactions | Which channel needs a reliability review? | [Run](queries/T1.js) | [View](T1.png) | UPI has the highest failure share at 4.52% |
| T2 | Harsh Sharma 075025 · Transactions | Which month needs the highest daily ATM cash supply? | [Run](queries/T2.js) | [View](T2.png) | February averaged ₹93,600 a day |
| B1 | Manjeet Kumar 075031 · Branches | Which branches carry the largest servicing load? | [Run](queries/B1.js) | [View](B1.png) | Dwarka has 120 active accounts and Mumbai Fort has 119 |

## Reading the figures

The 13 December 2026 portfolio snapshot covers 1,200 accounts, 1,000 customers, 300 loans and 10 branches. Transactions cover calendar 2025. One lakh equals INR 100,000. For T1, 381 failures divided by 9,998 attempts gives 3.81%. For G1, only 298 failures pass the account and customer date checks. Repeated failures count as one signal per customer and branch.

The joint review measures the number of cases where two teams can act together. An office with a large loan balance can still have few overlapping cases. Compare case counts with exposure before assigning staff. During a pilot, measure verified closures per staff hour and duplicate contacts.

## Scope

The student-supplied retail banking simulation also supports the individual BankPulse assignment. T1 and T2 revisit that analysis. The group adds account, loan and customer decisions and a new cross-collection case definition. Confirm reuse expectations with the instructor. Read the [limitations](Data_Model.md) before drawing conclusions.

AI helped with code, analysis, dashboards, slides and GitHub uploads.
