-- 05_subcategory_performance.sql
-- Subcategory performance ranked by revenue with loss-making indicator
SELECT
    category,
    sub_category,
    COUNT(*) AS line_items,
    COUNT(DISTINCT order_id) AS orders,
    SUM(quantity) AS units_sold,
    ROUND(SUM(sales), 2) AS revenue,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
    ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct,
    SUM(CASE WHEN profit < 0 THEN 1 ELSE 0 END) AS loss_lines
FROM orders
GROUP BY category, sub_category
ORDER BY revenue DESC;
