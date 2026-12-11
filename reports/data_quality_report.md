# NEXUS BI — Data Quality & Pipeline Execution Report

- **Dataset:** Sample Superstore (Fictional Sample Retail Dataset)
- **Executed At (UTC):** 2026-12-11T14:18:56.171517+00:00
- **Pipeline Duration:** 1149 ms
- **Quality Score:** 98.5%

## Record & Financial Reconciliation

| Metric | Value |
| --- | ---: |
| Raw Order Lines | 10,194 |
| Clean Order Lines | 10,194 |
| Distinct Orders | 5,111 |
| Distinct Customers | 804 |
| Distinct Products | 1,862 |
| Returned Order Lines | 800 |
| Total Sales | $2,326,534.35 |
| Total Profit | $292,296.81 |
| Profit Margin | 12.56% |
| Average Order Value | $455.20 |
| Average Shipping Days | 3.96 |

## Validation & Quality Checks

| Check ID | Check Name | Category | Status | Affected Rows | Details |
| --- | --- | --- | --- | ---: | --- |
| CHK-01 | Schema Completeness (Orders, People, Returns) | Schema | PASS | 0 | All 21 Orders columns, 2 People columns, and 2 Returns columns verified. |
| CHK-02 | Missing / Null Value Scan | Completeness | PASS | 0 | 0 null cells detected across 10,194 rows × 21 columns. |
| CHK-03 | Exact Full-Row Duplicate Detection | Uniqueness | PASS | 0 | 0 exact full-row duplicates found. |
| CHK-04 | Composite Key (Order ID, Product ID) Collision Check | Uniqueness | WARN | 11 | 11 repeated (Order ID, Product ID) pairs flagged (2 with identical metrics; preserved with audit flag so total revenue matches source). |
| CHK-05 | Date Parsing & Chronological Integrity (Ship >= Order) | Validity | PASS | 0 | Order dates parsed cleanly (2023-01-03 to 2026-12-30); 0 shipments precede order date. |
| CHK-06 | Numerical Range Validation (Sales >= 0, Qty > 0, 0 <= Discount <= 1) | Validity | PASS | 0 | Sales range [0.44, 22638.48], Quantity range [1, 14], Discount range [0.00, 0.80]. |
| CHK-07 | Profitability Anomaly Detection (Negative Margin Lines) | Business Logic | INFO | 1,901 | 1901 order lines (18.6%) recorded negative profit, strongly correlated with >= 20% discounting. |
| CHK-08 | Referential Join Coverage (Returns & Regional Managers) | Referential | PASS | 800 | Matched 296 returned Order IDs (800 order lines) and 4 Regional Managers across 100% of rows. |
