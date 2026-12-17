# Run one query at a time

From the project directory run `mongosh --file run.js` to initialise the isolated team database. Then run a single query, for example `mongosh --file queries/G1.js`. Each script uses the same collection and stages as [pipelines.json](../pipelines.json). The queue and pairs scripts return supporting detail.

[Execution reports](../output/) · [Business questions](../documentation/Problem_statements.md)

- [A1](A1.js) on Accounts
- [queue](queue.js) on Accounts
- [A2](A2.js) on Accounts
- [L1](L1.js) on Loans
- [L2](L2.js) on Loans
- [C1](C1.js) on Customers
- [C2](C2.js) on Customers
- [T1](T1.js) on Transactions
- [T2](T2.js) on Transactions
- [pairs](pairs.js) on Accounts
- [G1](G1.js) on Accounts

- [B1](B1.js) on Branches
