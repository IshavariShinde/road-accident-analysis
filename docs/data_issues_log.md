# Data Issues Log

Source: MoRTH, Road Accidents in India 2023

| # | Issue | Table | Decision |
|---|-------|-------|----------|
| 1 | Ladakh has no values for 2019 and 2020 | state accidents | Kept as NaN (not reported), not filled with 0 |
| 2 | Daman & Diu has a value only for 2019 | state accidents | Kept as NaN, noted in README |
| 3 | Data was in wide format (one column per year) | all tables | Converted to long format |
| 4 | Time-of-day table has an "Unknown time" row | time of day | Kept as period = Unknown, excluded from the day/night comparison |
| 5 | City names misspelled in the source (Khozikode, Vadodra, Vizaq, etc.) | cities | Standardised to correct spellings |
| 6 | Source data is state and city level, not GPS | all tables | Defined "hotspot" as a state or city; stated as a limitation |
