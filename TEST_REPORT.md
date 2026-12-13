# Data Cleaning Assistant – Testing Report

## 1. Project Information

Project: Data Cleaning Assistant  
Testing Phase: Phase 11  
Backend: Python Flask  
Data Processing: Pandas  
Frontend: Chrome Extension  
Visualization: Chart.js

## 2. Automated Testing

Command: `python -m pytest tests\test_app.py -v` (project virtual environment)

| Test | Expected Result | Actual Result | Status |
|---|---|---|---|
| Health API | HTTP 200 | HTTP 200 with healthy status | Passed |
| CSV Analysis | Successful | Correct rows, columns, missing values and duplicate count | Passed |
| Invalid File | Rejected | HTTP 400; non-CSV file rejected | Passed |
| Cleaning Preview | Successful | Duplicates and missing rows handled as requested | Passed |
| Visualization API | Successful | Missing, duplicate and numeric distribution data returned | Passed |
| CSV Download | Successful | CSV attachment returned with cleaned rows | Passed |
| Empty CSV | Rejected | HTTP 400; empty CSV rejected | Passed |

Result: **7 passed in 1.54 seconds**, with no warnings.

## 3. Available Dataset Testing

These are the CSV files present in the project. Each was sent to the backend analysis endpoint.

| Dataset | Test Purpose | Actual Result | Status |
|---|---|---|---|
| `advanced_test.csv` | Mixed numeric/date content, duplicates | 6 rows, 5 columns, 1 duplicate; analysis succeeded | Passed |
| `dirty_sales.csv` | Missing values and duplicates | 5 rows, 5 columns, 2 missing values, 1 duplicate; analysis succeeded | Passed |
| `sample_sales.csv` | Basic retail sales data | 5 rows, 4 columns; analysis succeeded | Passed |
| `log_full_export.csv` | Timestamp and text validation | File not present in the project | Not tested |
| Retail / E-commerce / HR datasets | Domain-specific data validation | Dataset files not present in the project | Not tested |

## 4. Performance Testing

Analysis endpoint timings for generated in-memory CSVs under Python 3.14; these are local backend measurements, not Chrome-extension end-to-end timings.

| File Size | Processing Time | Status |
|---|---:|---|
| Approximately 100 KiB | 0.0054 s | Passed |
| Approximately 1 MiB | 0.0205 s | Passed |
| Approximately 5 MiB | 0.0612 s | Passed |
| Approximately 15 MiB | 0.1691 s | Passed |
| Above 20 MiB | Rejected with HTTP 413 | Passed |

## 5. Final Observations

- Data analysis returned correct row, column, missing-value and duplicate counts for the tested datasets.
- Cleaning preview removed the expected duplicate and row with missing data in the automated fixture.
- Visualization data and cleaned CSV download passed automated endpoint checks.
- The backend rejected a request above its configured 20 MiB limit.
- Browser rendering, chart appearance, and Chrome-extension upload validation have not been tested end to end.

## 6. Final Testing Conclusion

Backend automated tests passed (7/7). The three project CSV files and backend upload-size behavior were also verified. Testing with external retail, e-commerce, HR and log datasets, plus browser-level extension checks, remains pending.
