-- 01_overall_kpis.sql
-- Overall Business KPIs across Sample Superstore (Fictional Retail Dataset)
SELECT
    COUNT(*) AS total_line_items,
    COUNT(DISTINCT order_id) AS total_orders,
    COUNT(DISTINCT customer_id) AS total_customers,
    COUNT(DISTINCT product_id) AS total_products,
    SUM(quantity) AS units_sold,
    ROUND(SUM(sales), 2) AS total_revenue,
    ROUND(SUM(profit), 2) AS total_profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
    ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS avg_order_value,
    ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
    ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct,
    COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) AS returned_orders,
    ROUND(
        COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0 / NULLIF(COUNT(DISTINCT order_id), 0),
        2
    ) AS return_rate_pct
FROM orders;
