# NEXUS BI — Testing Documentation

## 1. Automated Backend & Data Reconciliation Suite
File: [`tests/test_nexus_bi.py`](../tests/test_nexus_bi.py)

Run with:
```powershell
.\.venv\Scripts\python.exe -m unittest tests/test_nexus_bi.py -v
```

### Verified Test Cases (`7/7 PASS`)
1. `test_01_reconciliation_with_raw_excel`: Confirms `/api/overview` matches `sample_-_superstore.xls` to the cent (`$2,326,534.35` sales, `$292,296.81` profit, `5,111` distinct orders, `804` customers, `38,654` units, `12.56%` margin, `$455.20` AOV).
2. `test_02_all_sql_analytics_files_execute`: Executes all 13 `.sql` files in `sql/queries/` against `data/nexus_bi.db` and confirms non-empty valid result sets.
3. `test_03_all_endpoints_and_filters`: Verifies HTTP 200 across all API routes with active date, region, segment, category, search, sort, and pagination parameters.
4. `test_04_drilldowns`: Verifies `/api/customers/{customer_id}` and `/api/orders/{order_id}` return valid customer and order line-item drill-downs.
5. `test_05_sql_sandbox_security`: Verifies valid `WITH`/`SELECT` execution and confirms HTTP 400 rejection for `DELETE`, `DROP`, `PRAGMA`, `UPDATE`, and multi-statement injection.
6. `test_06_exports_csv_excel_pdf`: Verifies CSV (all 5 datasets), Excel (`.xlsx` PK signature), and PDF (`%PDF` header) downloads.
7. `test_07_quality_report_file_exists`: Confirms `reports/data_quality_report.json` exists with 10,194 clean order lines.

## 2. Frontend TypeScript, Build & Headless Browser Checks
- `npm run build` (`tsc -b && vite build`): 0 TypeScript errors, clean production bundle (`dist/`).
- Live proxy & Swagger verification: HTTP 200 across `http://127.0.0.1:5173/api/*` and `http://127.0.0.1:8000/docs`.
- Headless Chrome DOM rendering across all 10 routes (`/`, `/sales`, `/products`, `/regional`, `/customers`, `/shipping`, `/explorer`, `/quality`, `/reports`, `/settings`) verified rendered components, real dataset values, and zero error banners.
