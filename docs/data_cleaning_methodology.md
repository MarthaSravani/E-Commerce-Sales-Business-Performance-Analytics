# NEXUS BI — Data Cleaning & ETL Methodology

Pipeline implementation: [`src/pipeline/etl.py`](../src/pipeline/etl.py)

## 1. Non-Destructive Extraction
- Reads `data/raw/sample_-_superstore.xls` (`Orders`, `People`, `Returns` sheets) in read-only mode via `pandas.read_excel` (`xlrd`).
- Original Excel file is never modified.

## 2. Schema & Completeness Checks
- Verifies all 21 expected `Orders` columns, 2 `People` columns, and 2 `Returns` columns are present before transformation.
- Scans all 10,194 × 21 cells for missing/null values (`0` nulls detected).

## 3. Duplicate Detection Policy
- **Exact full-row duplicates:** `0` found.
- **Composite key `(Order ID, Product ID)` collisions:** `11` repeated pairs detected (`2` with identical sales/quantity/profit metrics, `9` split-line items with distinct quantities/prices).
- Rather than silently dropping rows and distorting financial reconciliation against the source workbook, all 10,194 lines are preserved and tagged with `is_duplicate_order_product = 1` for audit visibility in the Data Quality screen.

## 4. Type Standardization & Validation
- Trims leading/trailing whitespace across all string dimensions; stores `postal_code` as string to preserve leading zeros.
- Parses `Order Date` and `Ship Date` into ISO-8601 `YYYY-MM-DD` strings and verifies `ship_date >= order_date` across 100% of rows (0 violations).
- Casts `sales`, `discount`, `profit` to `float` and `quantity`, `row_id` to `int`; validates `sales >= 0`, `quantity > 0`, and `0 <= discount <= 1` (0 violations).

## 5. Feature Engineering & Enrichment
- Derives `order_year`, `order_month`, `order_quarter`, `order_year_month`, `order_year_quarter`.
- Computes `shipping_days = (Ship Date - Order Date).days`, `profit_margin_pct`, `sales_per_unit`, `is_profitable`, and `discount_band`.
- Joins `Returns` (`is_returned` on `order_id`, matching 296 orders / 800 lines) and `People` (`regional_manager` on `region`).

## 6. Storage & Reconciliation
- Exports `data/clean/superstore_clean.csv` and `data/processed/superstore_enriched.csv`.
- Loads `data/nexus_bi.db` with 10 analytical indexes and writes `reports/data_quality_report.json` and `reports/data_quality_report.md`.
- Reconciled totals: `$2,326,534.35` Sales, `$292,296.81` Profit, `5,111` distinct orders, `804` distinct customers.
