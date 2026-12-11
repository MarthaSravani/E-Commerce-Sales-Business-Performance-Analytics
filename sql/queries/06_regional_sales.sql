-- 06_regional_sales.sql
-- Regional performance joined with Regional Managers and Return Rate
SELECT
    region,
    MAX(regional_manager) AS regional_manager,
    COUNT(DISTINCT state) AS state_count,
    COUNT(DISTINCT city) AS city_count,
    COUNT(DISTINCT order_id) AS orders,
    COUNT(DISTINCT customer_id) AS customers,
    ROUND(SUM(sales), 2) AS revenue,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
    ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov,
    ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
    ROUND(
        COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0 / NULLIF(COUNT(DISTINCT order_id), 0),
        2
    ) AS return_rate_pct
FROM orders
GROUP BY region
ORDER BY revenue DESC;
