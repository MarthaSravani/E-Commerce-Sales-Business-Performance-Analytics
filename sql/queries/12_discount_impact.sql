-- 12_discount_impact.sql
-- Discount band impact on margin and loss-making rate
SELECT
    discount_band,
    COUNT(*) AS line_items,
    COUNT(DISTINCT order_id) AS orders,
    ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct,
    ROUND(SUM(sales), 2) AS revenue,
    ROUND(SUM(profit), 2) AS profit,
    ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
    SUM(CASE WHEN profit < 0 THEN 1 ELSE 0 END) AS loss_lines,
    ROUND(SUM(CASE WHEN profit < 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) AS loss_rate_pct
FROM orders
GROUP BY discount_band
ORDER BY avg_discount_pct ASC;
