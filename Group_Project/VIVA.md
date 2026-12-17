# Twelve-minute presentation and five-minute Q&A

| Time | Speaker | Slides | Demonstration |
|---|---|---|---|
| 0:00–1:30 | Harsh | 1–2 | Introduce the pilot and separate snapshot from event dates |
| 1:30–3:30 | Sambhav · Accounts | 3–4 | Open A1 and compare the A2 account holders |
| 3:30–5:30 | Suyash · Loans | 5–6 | Explain Pune backlog and 2024 cohort |
| 5:30–7:30 | Piyush · Customers | 7–8 | Switch C1 between counts and rates, then open C2 table |
| 7:30–9:30 | Harsh · Transactions | 9–10 | Contrast UPI with branches and toggle T2 monthly totals |
| 9:30–10:30 | Manjeet · Branches | 11 | Explain the B1 servicing load estimate |
| 10:30–12:00 | Whole group · Branch Priority | 12–13 | Expand G1 cases and defend the two-office pilot |

**Why Jaipur and Mumbai rather than Pune?** Pune leads a single queue. The pilot coordinates different types of work for one customer at one office. These are distinct decisions.

**Why 60 cases but 53 customers?** A person can use several branches. The key is customer plus branch. De-duplicate across offices before any outreach.

**What does one case look like?** C00757 at BR006 has a balance exception, an unverified KYC record and a date-eligible failure. Three signals make one case. Status and dates need manual verification.

**What if the threshold changes?** With three signals only two cases remain. Two is the smallest number that needs coordination. No weighting or invented cost model is required.

**How would we judge success?** Compare review time, repeat contacts and unresolved cases before and after a small pilot with a comparable non-pilot branch. No outcome data establishes savings yet.

**Why Redis?** It serves one checked aggregate snapshot for fast repeated dashboard views. MongoDB remains the source. If the cache is unavailable, demonstrate the offline HTML and screenshots. Do not describe a cached report as streaming data.