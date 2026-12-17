# Big Data Management & Analytics

**Sambhav Mittal** · Roll No. **075039**

## Submission guide

| Work | Question | Evidence |
|---|---|---|
| [Assignment 1 · PageTurn](Assignment%201/assignment1/assignment1/) | How can messy online bookstore data be cleaned, modelled and queried? | [Cleaning log](Assignment%201/assignment1/assignment1/docs/cleaning_log.md) · [Results](Assignment%201/assignment1/assignment1/docs/queries_and_results.md) |
| [Assignment 2 · Banking Account Analytics](Assignment%202/) | Where is dormant money, and which customers need relationship coverage? | [Analysis](Assignment%202/Business_Analysis.md) · [Queries](Assignment%202/Assignment_2/a2/queries/) |
| [Group Project · Banking Analytics](Group_Project/) | Which branches should pilot a joint review? **My vertical: Accounts** | [Report](Group_Project/report.md) · [Gallery](Group_Project/Gallery.md) |

## Assignment 1 · MongoDB Basics & Data Preparation

**PageTurn** is a fictional online bookstore with customers, books and orders. All data is synthetic.

| Collection | Raw | Clean | Treatment |
|---|---:|---:|---|
| customers | 312 | 300 | 12 duplicate accounts merged and their orders re-pointed |
| products | 60 | 60 | Values repaired where needed |
| orders | 1,515 | 1,479 | 15 double submissions removed, 21 unusable orders quarantined |

- **Cleaning:** 31 checks run before and after, covering dates, spelling variants, text stored as numbers, wrong totals and broken references.
- **Design:** order lines and payment are embedded; customers and products are referenced.
- **Queries:** insert, update and delete demo plus 27 read queries, with `$jsonSchema` validators and indexes.

[Project notes](Assignment%201/assignment1/assignment1/README.md) · [Data dictionary](Assignment%201/assignment1/assignment1/docs/data_dictionary.md) · [Relationships](Assignment%201/assignment1/assignment1/docs/relationships.md)

## Assignment 2 · Two Business Problems

**Dormant Money and Customer Concentration**, using 1,200 accounts across 10 branches.

| Business problem | Finding | Recommendation |
|---|---|---|
| Dormant and closed-account money | 76 dormant accounts hold ₹1.31 crore. All 34 closed accounts still show a balance, totalling ₹65.76 lakh. | Reconcile closed accounts first, then contact dormant holders, largest balance first. |
| Customer concentration | The top 65 active customers hold 25.3% of active balances. 280 customers hold accounts in two or more branches. | Assign relationship ownership by customer. Pilot with the 96 customers holding three or more active accounts. |

Differences in branch dormancy rates are not statistically distinguishable from chance (chi-square p = 0.64), so branches are ranked by money at stake.

[Project notes](Assignment%202/README.md) · [Cleaning and validation](Assignment%202/Assignment_2/a2/documentation/Cleaning_validation_log.md) · [Data dictionary](Assignment%202/Assignment_2/a2/documentation/Data_dictionary.md) · [Outputs](Assignment%202/Assignment_2/a2/output/)

## Group Project · Banking Analytics

### My contribution: Accounts (A1 and A2)

| ID | Business question | Stakeholder | Finding | Evidence |
|---|---|---|---|---|
| A1 | Where should Operations reconcile balances first? | Account operations lead | Jaipur Central holds ₹26.23 lakh across 13 dormant or closed accounts | [Query](Group_Project/queries/A1.js) · [Chart](Group_Project/A1.png) |
| A2 | Who needs one relationship manager across branches? | Relationship manager | Customer C00335 holds ₹12.70 lakh across five branches | [Query](Group_Project/queries/A2.js) · [Chart](Group_Project/A2.png) |

![A1: Inactive account balances by branch](Group_Project/A1.png)

![A2: Active accounts by holder](Group_Project/A2.png)

**Presentation responsibility:** inactive balances and multi-branch account holders. These two problems build on the account analysis in Assignment 2.

### Shared group conclusion (G1)

Pilot joint reviews at **Jaipur Central and Mumbai Fort**. Each has 9 qualifying cases, together 18 of 60 (30%). A case is one customer at one branch with at least two different signals.

![G1: Which branches should pilot a joint review](Group_Project/G1.png)

### Team

| Member | Roll number | Vertical | Problems |
|---|---|---|---|
| **Sambhav Mittal** | **075039** | **Accounts** | **A1, A2** |
| Harsh Sharma | 075025 | Transactions | T1, T2 |
| Suyash Raj Sitlani | 075046 | Loans | L1, L2 |
| Piyush Deswal | 075036 | Customers | C1, C2 |
| Manjeet Kumar | 075031 | Branches | B1 |
| Whole group | | Branch Priority | G1 |

[Presentation](Group_Project/Banking_Analytics_Group%201.pptx) · [Data model](Group_Project/Data_Model.md) · [Query guide](Group_Project/Query_Guide.md) · [Validation checks](Group_Project/Checks.md)

## Tools

Python · MongoDB · MongoDB Compass · mongosh

*AI use: Claude (Anthropic) helped with the individual assignments. AI also helped with the group project's code, analysis, dashboards and slides.*
