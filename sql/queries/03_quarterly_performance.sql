-- 03_quarterly_performance.sql
-- Quarterly performance with Year-over-Year (YoY) revenue growth
WITH quarterly AS (
    SELECT
        order_year_quarter AS year_quarter,
        order_year,
        order_quarter,
        ROUND(SUM(sales), 2) AS revenue,
        ROUND(SUM(profit), 2) AS profit,
        COUNT(DISTINCT order_id) AS orders,
        COUNT(DISTINCT customer_id) AS customers,
        SUM(quantity) AS units_sold
    FROM orders
    GROUP BY order_year_quarter, order_year, order_quarter
)
SELECT
    q.year_quarter,
    q.order_year,
    q.order_quarter,
    q.revenue,
    q.profit,
    q.orders,
    q.customers,
    q.units_sold,
    ROUND(q.revenue / NULLIF(q.orders, 0), 2) AS aov,
    ROUND(q.profit * 100.0 / NULLIF(q.revenue, 0), 2) AS profit_margin_pct,
    ROUND(
        (q.revenue - prev.revenue) * 100.0 / NULLIF(prev.revenue, 0),
        2
    ) AS yoy_revenue_growth_pct
FROM quarterly q
LEFT JOIN quarterly prev
    ON prev.order_year = q.order_year - 1
   AND prev.order_quarter = q.order_quarter
ORDER BY q.order_year, q.order_quarter;
