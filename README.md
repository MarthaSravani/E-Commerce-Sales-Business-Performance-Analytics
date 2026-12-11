# E-Commerce-Sales-Business-Performance-Analytics
# NEXUS BI — E-Commerce Sales & Business Performance Analytics

An enterprise-grade, full-stack Business Intelligence platform built with **React, TypeScript, Tailwind CSS, Recharts, FastAPI, Pandas, NumPy, SQLAlchemy, and SQLite**.
**NEXUS BI** is a full-stack Business Intelligence & Retail Analytics platform built to transform raw transactional order data into executive KPIs, margin diagnostics, customer RFM cohorts, fulfillment SLA tracking, interactive SQL exploration, and automated Excel/CSV/PDF reporting.

> **Dataset Notice:** All metrics, orders, customer names, and product SKUs are derived from the **Sample Superstore** workbook (`data/raw/sample_-_superstore.xls`), which is **fictional sample retail data** covering 2023–2026.
> **Dataset Disclosure:** All figures, customers, orders, and product SKUs are computed live from the **Sample Superstore** workbook (`data/raw/sample_-_superstore.xls`), which is **fictional sample retail data** spanning `2023-01-03` to `2026-12-30`.

---

## 1. Problem Statement & Objectives
## Table of Contents
1. [Project Overview & Problem Statement](#1-project-overview--problem-statement)
2. [Verified Dataset & Key Business Insights](#2-verified-dataset--key-business-insights)
3. [System Architecture](#3-system-architecture)
4. [Technology Stack](#4-technology-stack)
5. [Application Screens (10 Views)](#5-application-screens-10-views)
6. [Business Calculation Standards](#6-business-calculation-standards)
7. [SQL Analytics & Read-Only Workbench](#7-sql-analytics--read-only-workbench)
8. [Project Folder Structure](#8-project-folder-structure)
9. [Setup & Execution (Windows PowerShell)](#9-setup--execution-windows-powershell)
10. [API Reference](#10-api-reference)
11. [Testing & Verification](#11-testing--verification)
12. [Documentation Index](#12-documentation-index)
13. [Future Improvements](#13-future-improvements)

Retail and e-commerce teams often struggle with fragmented Excel spreadsheets where revenue is tracked separately from discounting, shipping lead times, product returns, and customer retention. High top-line revenue can mask margin erosion caused by aggressive discounting or slow fulfillment.
---

**Objectives:**
1. Build an automated, auditable **Python ETL pipeline** that ingests `sample_-_superstore.xls` without altering raw source data, validates quality, engineers analytical features, and loads an indexed SQLite warehouse (`data/nexus_bi.db`).
2. Implement **13 reusable SQL analytics queries** covering KPIs, seasonality, category/subcategory margins, RFM customer segmentation, shipping SLAs, discount impact, and SQL window functions.
3. Expose a **FastAPI REST API** with period-aligned YoY/MoM comparisons, drill-downs, safe read-only SQL execution, and CSV/Excel/PDF exports.
4. Deliver a **10-screen React + TypeScript BI frontend** faithful to the NEXUS BI Stitch design system (navy sidebar `#001432`, blue accent `#2563EB`, Inter + Spline Sans Mono typography, tabular numbers, global cross-filters).
## 1. Project Overview & Problem Statement

Retail and e-commerce teams frequently rely on disconnected spreadsheets where gross sales are tracked independently of discounting, fulfillment speed, product returns, and customer retention. Top-line revenue growth can hide severe margin erosion—such as high-discount furniture or technology lines losing money on every unit shipped.

**NEXUS BI solves this end-to-end by delivering:**
- An **automated, non-destructive Python ETL pipeline** that validates raw Excel data, engineers analytical features, logs audit checks, and builds an indexed SQLite warehouse.
- A **FastAPI + SQLAlchemy backend** computing accurate, filter-responsive aggregations, period-aligned YoY/MoM comparisons, customer/order drill-downs, safe read-only SQL execution, and dynamic exports.
- A **10-screen React + TypeScript BI frontend** following the NEXUS BI Stitch design system (`#001432` navy sidebar, `#2563EB` blue accent, `Inter` + `Spline Sans Mono`, `tabular-nums`, sticky global cross-filters, and interactive Recharts visualizations).

---

## 2. Key Features
## 2. Verified Dataset & Key Business Insights

- **10 Complete BI Screens:**
  1. **Executive Overview** — Revenue, Profit, Distinct Orders, AOV, Shipping & Return KPIs, Revenue/Profit trajectory, Category Mix, Regional chart, Top SKUs.
  2. **Sales Analytics** — Monthly/Quarterly/Yearly granularity toggle, YoY monthly trajectory overlay, Customer Segment share, Subcategory ranking, Quarterly AOV & YoY table.
  3. **Product Performance** — All 17 subcategories revenue vs profit, Discount Band margin erosion analysis, searchable/sortable SKU table, Loss-Making SKUs tab.
  4. **Regional Analysis** — Click-to-filter Regional Manager scorecards (West, East, Central, South), Top Cities, searchable State/Province performance table.
  5. **Customer Intelligence** — NTILE(5) RFM Segmentation (Champions, Loyal, At Risk, etc.), Segment LTV cards, searchable directory with **Customer Order History Drill-Down**.
  6. **Order & Shipping Analytics** — Fulfillment lead-time histogram, Ship Mode SLA selector, Return Rate breakdown, and **Order Line-Item Drill-Down**.
  7. **Data Explorer** — Full server-side search/sort/filter/pagination across 10,194 order lines + **Read-Only SQL Workbench** with all 13 saved `.sql` presets.
  8. **Data Quality & Pipeline Monitoring** — 8 automated audit checks, 98.5% quality score, flagged composite key inspection, pipeline execution history, and live **Re-Run ETL** trigger.
  9. **Reports & Exports** — Dynamic CSV, styled multi-sheet Excel (`.xlsx`), and Executive PDF exports honoring active global filters.
  10. **Settings** — Persisted analyst profile, KPI currency precision, SQL workbench row limit, and disclosure badge controls.
- **Accurate Aggregation Logic:** Distinct order counts (`COUNT(DISTINCT order_id)`), distinct customers, true profit margin (`SUM(profit) / SUM(sales) * 100`), true AOV (`SUM(sales) / COUNT(DISTINCT order_id)`), and period-aligned comparisons.
- **Source Workbook:** `data/raw/sample_-_superstore.xls` (3 sheets: `Orders`, `People`, `Returns`)
- **Scale:** `10,194` order lines · `5,111` distinct orders · `804` distinct customers · `1,862` product SKUs · `17` subcategories
- **Geographic Scope:** United States (`9,994` lines) and Canada (`200` lines) across `4` regions (`West`, `East`, `Central`, `South`)
- **Reconciled Portfolio Totals:**
  - **Total Revenue:** `$2,326,534.35`
  - **Total Profit:** `$292,296.81` (`12.56%` overall profit margin)
  - **Units Sold:** `38,654`
  - **Average Order Value (AOV):** `$455.20`
  - **Average Shipping Lead Time:** `3.96 days`
  - **Returned Orders:** `296` unique orders (`5.79%` return rate, `800` order lines)
- **Key Analytical Findings:**
  - `1,901` order lines (`18.6%`) have negative profit, heavily concentrated in orders discounted `>= 20%` (whereas `0%` discount lines average `29.56%` margin with `0%` loss lines).
  - **Technology** leads category profitability (`$839,893.28` sales, `$146,543.38` profit, `17.45%` margin).
  - **West** is the highest-performing region (`$739,813.61` sales, `$110,798.82` profit, `14.98%` margin, managed by Sadie Pawthorne).

---

## 3. Architecture
## 3. System Architecture

```
sample_-_superstore.xls (Raw, Read-Only)
          │
          ▼  [Python ETL: src/pipeline/etl.py]
data/clean/superstore_clean.csv + data/nexus_bi.db (SQLite) + reports/data_quality_report.*
          │
          ▼  [SQLAlchemy 2.0 + FastAPI: src/backend/main.py]
REST API (/api/*) + Safe Read-Only SQL Sandbox + CSV/XLSX/PDF Generators
          │
          ▼  [Vite Proxy /api -> 127.0.0.1:8000]
React + TypeScript + Tailwind CSS + Recharts Frontend (10 Screens)
```
```text
+-------------------------------------------------------------------+
|  RAW SOURCE (Read-Only)                                           |
|  data/raw/sample_-_superstore.xls  (Orders | People | Returns)    |
+-------------------------------------------------------------------+
                                  |
                                  v   [src/pipeline/etl.py — Pandas / NumPy]
+-------------------------------------------------------------------+
|  CLEANED DATA & WAREHOUSE                                         |
|  • data/clean/superstore_clean.csv                                |
|  • data/processed/superstore_enriched.csv                         |
|  • data/nexus_bi.db (SQLite + 10 analytical indexes)              |
|  • reports/data_quality_report.{json,md}                          |
+-------------------------------------------------------------------+
                                  |
                                  v   [src/backend/ — FastAPI + SQLAlchemy 2.0]
+-------------------------------------------------------------------+
|  REST API & EXPORT ENGINE  (http://127.0.0.1:8000)                |
|  • Period-aligned KPI & time-series endpoints (/api/*)            |
|  • Safe Read-Only SQL Sandbox (?mode=ro SQLite URI)               |
|  • CSV, Styled Multi-Sheet XLSX (openpyxl), & PDF (fpdf2)         |
+-------------------------------------------------------------------+
                                  |
                                  v   [Vite Proxy /api -> 127.0.0.1:8000]
+-------------------------------------------------------------------+
|  NEXUS BI WEB APPLICATION  (http://127.0.0.1:5173)                |
|  React 18 + TypeScript + Tailwind CSS + Recharts + Lucide Icons   |
+-------------------------------------------------------------------+
```

---

## 4. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, React Router, Lucide React |
| **Backend** | Python 3.11, FastAPI, Uvicorn, SQLAlchemy 2.0, Pydantic |
| **Data & Analytics** | Pandas, NumPy, SQLite, xlrd, 13 modular `.sql` analytics scripts |
| **Reporting** | OpenPyXL (`.xlsx`), FPDF2 (`.pdf`), Python `csv` (`.csv`) |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS (`@tailwindcss/forms`), Recharts, React Router v6, Lucide React |
| **Backend API** | Python 3.11, FastAPI, Uvicorn, SQLAlchemy 2.0 (`>=2.0,<2.1`), Pydantic |
| **Data & Warehouse** | Pandas, NumPy, SQLite 3, `xlrd`, 13 modular `.sql` analytics scripts |
| **Exports & Reporting** | OpenPyXL (`.xlsx`), FPDF2 (`.pdf`), Python `csv` (`.csv`) |

---

## 5. Dataset Description (`Sample Superstore`)
## 5. Application Screens (10 Views)

- **Source File:** `data/raw/sample_-_superstore.xls` (3 sheets: `Orders`, `People`, `Returns`)
- **Records:** 10,194 order lines | 5,111 distinct orders | 804 distinct customers | 1,862 distinct SKUs
- **Coverage:** `2023-01-03` to `2026-12-30` across United States (9,994 lines) & Canada (200 lines)
- **Headline Totals:** `$2,326,534.35` Revenue | `$292,296.81` Profit | `12.56%` Margin | `$455.20` AOV | `3.96` Avg Shipping Days
All screens share a persistent navy left navigation sidebar (`NEXUS BI`), responsive mobile drawer, notification alert center, and sticky global filter bar (**Date Range / Custom Dates, Region, Customer Segment, Product Category**):

1. **Executive Overview (`/`)** — Portfolio KPIs with YoY/period deltas, monthly Revenue & Profit area chart, Category Mix progress bars, Regional revenue chart, and Top 5 Revenue SKUs.
2. **Sales Analytics (`/sales`)** — Monthly/Quarterly/Yearly granularity switcher, Subcategory filter, YoY monthly trajectory overlay vs full timeline toggle, Customer Segment revenue share, Top Subcategories, and Quarterly AOV & YoY table.
3. **Product Performance (`/products`)** — Active/profitable SKU counts, 17-subcategory Revenue vs Profit bar chart, Discount Band margin erosion cards, searchable/sortable SKU table, and dedicated Loss-Making SKUs tab.
4. **Regional Analysis (`/regional`)** — Click-to-cross-filter Regional Manager scorecards (`West`, `East`, `Central`, `South`), Regional Revenue vs Profit comparison, Top Cities, and searchable State/Province performance table.
5. **Customer Intelligence (`/customers`)** — Repeat purchase rate, average LTV, `NTILE(5)` RFM Cohort chart (`Champions`, `Loyal Customers`, `Recent Customers`, `At Risk`, `Needs Attention`, `Hibernating`), segment LTV cards, and paginated customer directory with **Customer Order History Drill-Down**.
6. **Order & Shipping Analytics (`/shipping`)** — Average shipping duration, Fast (`<= 2d`) vs Extended (`> 5d`) SLA metrics, turnaround histogram, interactive Ship Mode SLA cards, and paginated order ledger with **Order Line-Item Drill-Down**.
7. **Data Explorer (`/explorer`)** — Two workspaces:
   - *Order Lines Explorer:* Server-side search, ship mode filter, profitability filter, returned-only toggle, sorting, pagination, and filtered CSV export.
   - *Read-Only SQL Workbench:* Load any of the 13 saved `.sql` analytics scripts or write custom `SELECT`/`WITH` queries directly against SQLite.
8. **Data Quality & Pipeline Monitoring (`/quality`)** — 98.5% quality score, 8 automated audit checks, flagged `(Order ID, Product ID)` inspection table, country breakdown, persisted `pipeline_runs` log, and live **Re-Run ETL Pipeline** button.
9. **Reports & Exports (`/reports`)** — One-click generation of filtered Executive PDFs, multi-sheet Excel workbooks, and 5 specialized CSV reports plus workspace artifact listing.
10. **Settings (`/settings`)** — Persisted analyst profile, currency decimal precision (`$0` vs `$0.00`), SQL row limit, fictional-data banner toggle, and system metadata.

---

## 6. Folder Structure
## 6. Business Calculation Standards

```
- **Revenue:** `SUM(sales)`
- **Profit:** `SUM(profit)`
- **Orders:** `COUNT(DISTINCT order_id)` *(order lines are never confused with unique orders)*
- **Customers:** `COUNT(DISTINCT customer_id)`
- **Units Sold:** `SUM(quantity)`
- **Profit Margin %:** `SUM(profit) / SUM(sales) * 100`
- **Average Order Value (AOV):** `SUM(sales) / COUNT(DISTINCT order_id)`
- **Average Shipping Days:** `AVG(ship_date - order_date)` in days
- **Period Comparisons:** Aligned prior periods (e.g., `FY 2026` vs `FY 2025`, `Q4 2026` vs `Q4 2025`, or equal-length preceding window for custom date ranges).

---

## 7. SQL Analytics & Read-Only Workbench

Thirteen reusable SQL scripts live in [`sql/queries/`](sql/queries/):

| Script | Description |
| --- | --- |
| `01_overall_kpis.sql` | Portfolio KPIs, distinct orders/customers, margin, AOV, return rate |
| `02_monthly_revenue_profit.sql` | 48-month trajectory with `LAG()` MoM revenue growth |
| `03_quarterly_performance.sql` | 16-quarter breakdown with YoY growth via self-join |
| `04_category_performance.sql` | Category sales, profit, margin, and window share % |
| `05_subcategory_performance.sql` | All 17 subcategories ranked with loss-line counts |
| `06_regional_sales.sql` | Regions joined with Regional Managers and return rates |
| `07_top_products.sql` | Top 20 SKUs by revenue |
| `08_loss_making_products.sql` | Top 20 loss-making SKUs and average discount |
| `09_customer_analytics.sql` | Segment revenue, AOV, and revenue per customer |
| `10_rfm_segmentation.sql` | `NTILE(5)` Recency, Frequency, Monetary scoring across 804 customers |
| `11_shipping_analysis.sql` | Ship Mode turnaround min/avg/max and return rates |
| `12_discount_impact.sql` | Profit margin & loss rate across 4 discount bands |
| `13_window_functions.sql` | Cumulative revenue & 3-month rolling average window functions |

The in-app SQL Workbench enforces single-statement `SELECT`/`WITH` syntax, blocks DDL/DML keywords (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `PRAGMA`, `ATTACH`), and connects via SQLite URI `?mode=ro`.

---

## 8. Project Folder Structure

```text
.
├── data/
│   ├── raw/sample_-_superstore.xls       # Unmodified raw Excel dataset
│   ├── clean/superstore_clean.csv        # Cleaned & standardized CSV
│   ├── processed/superstore_enriched.csv # Enriched CSV with derived features
│   └── nexus_bi.db                       # Indexed SQLite analytical database
│   ├── raw/sample_-_superstore.xls       # Original unmodified Excel dataset
│   ├── clean/superstore_clean.csv        # Standardized CSV output
│   ├── processed/superstore_enriched.csv # Feature-engineered CSV output
│   └── nexus_bi.db                       # Indexed SQLite analytical warehouse
├── docs/
│   ├── data_dictionary.md
│   ├── data_cleaning_methodology.md
│   ├── sql_documentation.md
│   └── testing_documentation.md
├── excel/                                # Generated multi-sheet Excel workbooks
├── frontend/                             # React + Vite + TypeScript UI
├── reports/                              # Data quality reports & PDF exports
├── sql/
│   └── queries/                          # 13 reusable SQL analytics files (01..13)
│   ├── data_dictionary.md                # Column-level schema reference
│   ├── data_cleaning_methodology.md      # ETL validation & duplicate policy
│   ├── sql_documentation.md              # SQL query catalog & sandbox security
│   └── testing_documentation.md          # Automated & browser test evidence
├── excel/
│   └── nexus_bi_executive_workbook.xlsx  # Generated multi-sheet Excel report
├── frontend/                             # React + Vite + TypeScript frontend
├── reports/
│   ├── data_quality_report.json          # Machine-readable quality audit
│   ├── data_quality_report.md            # Human-readable quality audit
│   └── nexus_bi_executive_report.pdf     # Generated Executive PDF report
├── sql/queries/                          # 13 modular analytical SQL scripts
├── src/
│   ├── backend/                          # FastAPI app, DB helpers, filter logic, exports
│   └── pipeline/                         # Pandas/NumPy ETL & data quality validator
│   ├── backend/                          # FastAPI app, DB helpers, filters, exports
│   └── pipeline/                         # ETL & data quality engine
├── tests/
│   └── test_nexus_bi.py                  # Automated integration & reconciliation suite
│   └── test_nexus_bi.py                  # Automated integration & reconciliation tests
├── .gitignore
├── requirements.txt
└── README.md
```

---

## 7. Installation & Execution (Windows PowerShell)
## 9. Setup & Execution (Windows PowerShell)

> **Windows Smart App Control Note:** SQLAlchemy `2.1.x` mandates compiled `_collections_cy.cp311-win_amd64.pyd` extensions which can trigger Windows Application Control (Event ID 3077). This project specifies `sqlalchemy>=2.0,<2.1` (`2.0.59` verified in `.venv`), preserving Windows security controls without disabling Smart App Control.
### Prerequisites
- Python `3.11+` (existing `.venv` configured)
- Node.js `18+` & `npm`

### 1. Run Data Pipeline (builds `data/nexus_bi.db` & quality reports)
> **Windows Environment Notes:**
> 1. **Smart App Control / SQLAlchemy:** SQLAlchemy `2.1.x` requires compiled `_collections_cy.cp311-win_amd64.pyd` binaries that can trigger Windows Application Control (Event ID 3077). `requirements.txt` pins `sqlalchemy>=2.0,<2.1` (`2.0.59`), which runs cleanly without disabling any Windows security feature.
> 2. **Folder Path `&` Character:** `frontend/package.json` invokes `node ./node_modules/typescript/bin/tsc` and `node ./node_modules/vite/bin/vite.js` directly so `npm run dev` and `npm run build` succeed in folders containing `&`.

### Step 1 — Run the ETL Pipeline (optional if `data/nexus_bi.db` already exists)
```powershell
.\.venv\Scripts\python.exe -m src.pipeline.etl
```

### 2. Start Backend API (Terminal 1)
### Step 2 — Start the FastAPI Backend (Terminal 1)
```powershell
.\.venv\Scripts\python.exe -m uvicorn src.backend.main:app --host 127.0.0.1 --port 8000
```

### 3. Start Frontend Dev Server (Terminal 2)
### Step 3 — Start the React Frontend (Terminal 2)
```powershell
cd frontend
npm install   # first time only
npm run dev
```

### Local URLs
### Local Access URLs
- **NEXUS BI Application:** `http://127.0.0.1:5173`
- **FastAPI Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`
- **Backend Root Status:** `http://127.0.0.1:8000/`

---

## 8. API Endpoints Summary
## 10. API Reference

| Endpoint | Purpose |
| Method & Endpoint | Description |
| --- | --- |
| `GET /api/health` | Health check, dataset label, row count, date coverage |
| `GET /api/filters/options` | Dynamic filter dropdown values |
| `GET /api/overview` | Executive KPIs, deltas, trends, category/region breakdown, alerts |
| `GET /api/sales` | Monthly/quarterly/yearly revenue, YoY trajectory, segment & AOV tables |
| `GET /api/products` | Subcategory matrix, discount impact bands, SKU search/sort, loss SKUs |
| `GET /api/regional` | Regional managers, states/provinces, top cities, return rates |
| `GET /api/customers` | RFM segmentation, segment LTV, paginated customer directory |
| `GET /api/customers/{customer_id}` | Customer lifetime summary & order history drill-down |
| `GET /api/shipping` | Ship mode SLAs, lead-time distribution, paginated order ledger |
| `GET /api/orders/{order_id}` | Order header & line-item drill-down |
| `GET /api/explorer` | Server-side search, sort, filter, pagination across 10,194 lines |
| `GET /api/sql/presets` & `POST /api/sql/execute` | Saved SQL templates & read-only SQLite execution |
| `GET /api/quality` & `POST /api/quality/rerun` | Quality audit metrics & on-demand ETL re-run |
| `GET /api/exports/csv`, `/excel`, `/pdf` | Filtered CSV, Excel (`.xlsx`), and PDF report downloads |
| `GET /` | API service status and application URLs |
| `GET /api/health` | SQLite health, dataset label, row/order count, date range |
| `GET /api/filters/options` | Distinct regions, segments, categories, subcategories, ship modes, years |
| `GET /api/overview` | Executive KPIs, period deltas, trends, category/region breakdown, alerts |
| `GET /api/sales` | Sales KPIs, median AOV, `monthly`/`quarterly`/`yearly` series, YoY overlay, segments |
| `GET /api/products` | SKU summary, 17 subcategories, discount impact bands, searchable/sortable SKUs, loss SKUs |
| `GET /api/regional` | Regional managers, states/provinces, top cities, region × category matrix |
| `GET /api/customers` | Segment LTV, RFM cohorts, paginated RFM customer directory |
| `GET /api/customers/{customer_id}` | Customer lifetime summary & complete order history drill-down |
| `GET /api/shipping` | Ship mode SLAs, lead-time histogram, category return rates, paginated order ledger |
| `GET /api/orders/{order_id}` | Order header & full line-item drill-down |
| `GET /api/explorer` | Server-side search, sort, ship mode/margin/return filtering, and pagination |
| `GET /api/sql/presets` | Lists all 13 saved `.sql` analytics queries |
| `POST /api/sql/execute` | Executes validated read-only `SELECT`/`WITH` SQL against SQLite |
| `GET /api/quality` | Quality report, 8 audit checks, duplicate key samples, and run history |
| `POST /api/quality/rerun` | Re-runs `src.pipeline.etl.run_pipeline()` on demand |
| `GET /api/reports/catalog` | Lists report templates and generated workspace files |
| `GET /api/exports/csv` | Streams filtered CSV (`orders`, `sales`, `products`, `customers`, `regional`) |
| `GET /api/exports/excel` | Generates & streams multi-sheet styled `.xlsx` workbook |
| `GET /api/exports/pdf` | Generates & streams Executive Performance PDF report |

---

## 9. Testing
## 11. Testing & Verification

Run the automated test suite and frontend production build:
Run the automated backend & reconciliation test suite:
```powershell
.\.venv\Scripts\python.exe -m unittest tests/test_nexus_bi.py -v
cd frontend; npm run build
```

Run TypeScript type-checking and production Vite build:
```powershell
cd frontend
npm run build
```

All `7/7` Python integration/reconciliation tests, production TypeScript build, live proxy endpoints, and headless Chrome DOM checks across all 10 routes pass. See [`docs/testing_documentation.md`](docs/testing_documentation.md) for details.

---

## 10. Future Improvements
## 12. Documentation Index

- Scheduled incremental data ingestion with Parquet/DuckDB archival option.
- Cohort retention heatmaps and automated Prophet/ARIMA revenue forecasting.
- Role-based authentication and multi-tenant workspace presets.
- [`docs/data_dictionary.md`](docs/data_dictionary.md) — Complete schema for all 31 `orders` columns and audit tables
- [`docs/data_cleaning_methodology.md`](docs/data_cleaning_methodology.md) — ETL cleaning rules, duplicate flagging policy, and reconciliation
- [`docs/sql_documentation.md`](docs/sql_documentation.md) — SQL analytics catalog and read-only sandbox controls
- [`docs/testing_documentation.md`](docs/testing_documentation.md) — Test coverage and verification results
- [`reports/data_quality_report.md`](reports/data_quality_report.md) — Latest generated pipeline audit report

---

## 13. Future Improvements

- Automated time-series revenue forecasting (Prophet / seasonal ARIMA overlay).
- Customer cohort retention matrix & churn-risk alerting.
- Incremental CSV/Excel upload workflow via UI with automated schema validation.
- Role-based authentication and shareable saved filter views.
