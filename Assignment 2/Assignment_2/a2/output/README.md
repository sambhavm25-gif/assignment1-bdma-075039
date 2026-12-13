# Outputs – Assignment 2

Results of the pipelines in `queries/` are in this folder:

- `all_results.json` – every validation count and pipeline result in one file
- `P1A…`, `P1B…`, `P1C…`, `P2A…`–`P2D…` `.csv` – one table per pipeline
- `P1A_dormant_balance_by_branch.png`, `P1B_closed_balance_by_branch.png`, `P2C_avg_balance_by_segment.png` – charts
- `dormancy_chi_square.txt` – supplementary statistics check (Python, p = 0.64)

## Add your own screenshots

These results were generated with an in-memory MongoDB emulator and cross-checked with pandas, because no MongoDB server was available when the files were produced. Run the four scripts on your Atlas cluster, confirm the numbers match, and save Compass screenshots here (for example `V9_closed_with_balance.png`, `P1A_dormant_by_branch.png`, `P2C_segments.png`).
