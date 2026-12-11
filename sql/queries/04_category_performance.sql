-- 04_category_performance.sql
-- Category-level sales, profit, margin, orders, and revenue share
SELECT
    category,
    COUNT(*) AS line_items,
    COUNT(DISTINCT order_id) AS orders,
    SUM(quantity) AS units_sold,
    ROUND(SUM(sales), 2) AS revenue,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
    ROUND(SUM(sales) * 100.0 / SUM(SUM(sales)) OVER (), 2) AS revenue_share_pct,
    ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct
FROM orders
GROUP BY category
ORDER BY revenue DESC;
