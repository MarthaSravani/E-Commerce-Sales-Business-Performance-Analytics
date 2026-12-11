# NEXUS BI — Data Dictionary

Dataset: **Sample Superstore (Fictional Sample Retail Data)**  
Database: `data/nexus_bi.db` | Clean CSV: `data/clean/superstore_clean.csv`

## 1. `orders` Table (10,194 rows × 31 columns)

| Column | Type | Source / Derived | Description |
| --- | --- | --- | --- |
| `row_id` | INTEGER | Raw (`Row ID`) | Unique sequential row identifier (1–10,194) |
| `order_id` | TEXT | Raw (`Order ID`) | Order identifier (5,111 distinct orders) |
| `order_date` | TEXT (ISO Date) | Standardized | Order placement date (`YYYY-MM-DD`, 2023-01-03 to 2026-12-30) |
| `ship_date` | TEXT (ISO Date) | Standardized | Shipment dispatch date (`YYYY-MM-DD`) |
| `ship_mode` | TEXT | Raw (`Ship Mode`) | Standard Class, Second Class, First Class, Same Day |
| `customer_id` | TEXT | Raw (`Customer ID`) | Unique customer identifier (804 distinct customers) |
| `customer_name` | TEXT | Raw (`Customer Name`) | Fictional customer full name |
| `segment` | TEXT | Raw (`Segment`) | Consumer, Corporate, Home Office |
| `country` | TEXT | Raw (`Country/Region`) | United States or Canada |
| `city` | TEXT | Raw (`City`) | Delivery city |
| `state` | TEXT | Raw (`State/Province`) | Delivery state or province |
| `postal_code` | TEXT | Raw (`Postal Code`) | Standardized string postal/ZIP code |
| `region` | TEXT | Raw (`Region`) | West, East, Central, South |
| `product_id` | TEXT | Raw (`Product ID`) | SKU identifier (1,862 distinct SKUs) |
| `category` | TEXT | Raw (`Category`) | Technology, Furniture, Office Supplies |
| `sub_category` | TEXT | Raw (`Sub-Category`) | 17 product subcategories |
| `product_name` | TEXT | Raw (`Product Name`) | Product title |
| `sales` | REAL | Raw (`Sales`) | Line-item gross revenue in USD |
| `quantity` | INTEGER | Raw (`Quantity`) | Units ordered on line item (1–14) |
| `discount` | REAL | Raw (`Discount`) | Fractional discount applied (0.00–0.80) |
| `profit` | REAL | Raw (`Profit`) | Line-item net profit in USD (negative indicates loss) |
| `order_year` | INTEGER | Derived | Calendar year extracted from `order_date` |
| `order_month` | INTEGER | Derived | Calendar month (1–12) |
| `order_quarter` | INTEGER | Derived | Calendar quarter (1–4) |
| `order_year_month` | TEXT | Derived | `YYYY-MM` period key for monthly time series |
| `order_year_quarter` | TEXT | Derived | `YYYY-Q#` period key for quarterly comparisons |
| `shipping_days` | INTEGER | Derived | `ship_date - order_date` in days (0–11) |
| `profit_margin_pct` | REAL | Derived | `ROUND((profit / sales) * 100, 2)` |
| `sales_per_unit` | REAL | Derived | `ROUND(sales / quantity, 2)` |
| `is_profitable` | INTEGER | Derived | `1` if `profit > 0`, else `0` |
| `discount_band` | TEXT | Derived | `0% (No Discount)`, `1%–19%`, `20%–39%`, `40%+` |
| `is_duplicate_order_product` | INTEGER | Derived (Audit) | `1` if `(order_id, product_id)` appears >1 time |
| `is_returned` | INTEGER | Joined (`Returns`) | `1` if `order_id` appears in `Returns` sheet |
| `regional_manager` | TEXT | Joined (`People`) | Regional manager assigned to `region` |

## 2. Supporting & Audit Tables

- **`regional_managers`**: `regional_manager`, `region` (4 rows)
- **`returns`**: `order_id`, `returned` (296 unique returned orders)
- **`pipeline_runs`**: Execution timestamp, duration (ms), row counts, quality score, status
- **`data_quality_checks`**: Audit check IDs (`CHK-01`..`CHK-08`), category, status, affected row counts, details
