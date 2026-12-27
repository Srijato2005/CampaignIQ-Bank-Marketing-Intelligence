# SQL analytics

Run `python scripts/run_sql.py` from the repository root. The script loads the original semicolon-separated CSV into in-memory SQLite as `campaigns`, appends a 1-based `source_row` and executes the queries below.

- `01_core_kpis.sql`: channel performance, previous outcome, contact frequency and class balance.
- `02_advanced_segmentation.sql`: CTE and window-function rankings, chronological split audit, and within-channel frequency comparisons.
- `results.json`: actual output from executing both SQL files, including field names and rows.

Rows are observations, not necessarily unique customers. Rates describe historic data.
