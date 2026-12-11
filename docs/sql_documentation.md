# NEXUS BI — SQL Analytics Documentation

All analytical queries live in `sql/queries/` and execute directly against `data/nexus_bi.db`. They are also surfaced as selectable presets inside the **Data Explorer → Read-Only SQL Workbench** screen.

## Query Catalog

| File | Purpose | Key Techniques |
| --- | --- | --- |
| `01_overall_kpis.sql` | Portfolio-wide KPIs | `COUNT(DISTINCT order_id)`, `NULLIF` margin & AOV protection |
| `02_monthly_revenue_profit.sql` | 48-month revenue, profit & MoM growth | CTE + `LAG()` window function |
| `03_quarterly_performance.sql` | 16-quarter performance & YoY growth | Self-join on `(order_year - 1, order_quarter)` |
| `04_category_performance.sql` | Category sales, margin & share % | `SUM(SUM(sales)) OVER ()` revenue share window |
| `05_subcategory_performance.sql` | All 17 subcategories + loss-line counts | Conditional `SUM(CASE WHEN profit < 0 ...)` |
| `06_regional_sales.sql` | Regional managers, states, shipping & returns | Multi-metric regional aggregation |
| `07_top_products.sql` | Top 20 products by revenue | `GROUP BY product_id` ordered descending |
| `08_loss_making_products.sql` | Top 20 loss-making SKUs | `HAVING SUM(profit) < 0 ORDER BY profit ASC` |
| `09_customer_analytics.sql` | Segment revenue, LTV, and AOV | Distinct customer & order counts |
| `10_rfm_segmentation.sql` | 804-customer RFM scoring | `julianday()` recency + `NTILE(5)` + cohort `CASE` |
| `11_shipping_analysis.sql` | Ship mode SLA & return rates | Min/Avg/Max shipping days + slow line flag |
| `12_discount_impact.sql` | Discount band margin erosion | Loss rate % across discount tiers |
| `13_window_functions.sql` | Cumulative & rolling 3-month revenue | `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` |

## Read-Only SQL Workbench Security Model
`POST /api/sql/execute` enforces:
1. Stripped comment check confirming single statement (`;` inside body rejected).
2. Statement must begin with `SELECT` or `WITH`.
3. Regex rejection of mutating/DDL keywords (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `CREATE`, `REPLACE`, `TRUNCATE`, `ATTACH`, `DETACH`, `PRAGMA`, `VACUUM`, `REINDEX`).
4. SQLite connection opened with URI `mode=ro` (`?mode=ro`) and capped at `max_rows <= 1000`.
