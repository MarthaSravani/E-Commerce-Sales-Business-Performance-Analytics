-- 11_shipping_analysis.sql
-- Shipping mode performance, delivery duration, and return rate
SELECT
    ship_mode,
    COUNT(DISTINCT order_id) AS orders,
    COUNT(*) AS line_items,
    ROUND(SUM(sales), 2) AS revenue,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
    MIN(shipping_days) AS min_shipping_days,
    MAX(shipping_days) AS max_shipping_days,
    SUM(CASE WHEN shipping_days > 5 THEN 1 ELSE 0 END) AS slow_lines_over_5_days,
    ROUND(
        COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0 / NULLIF(COUNT(DISTINCT order_id), 0),
        2
    ) AS return_rate_pct
FROM orders
GROUP BY ship_mode
ORDER BY orders DESC;
