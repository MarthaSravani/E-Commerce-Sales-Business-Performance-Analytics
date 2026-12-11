-- 02_monthly_revenue_profit.sql
-- Monthly revenue, profit, orders, margin, and month-over-month revenue growth
WITH monthly AS (
    SELECT
        order_year_month AS year_month,
        order_year,
        order_month,
        ROUND(SUM(sales), 2) AS revenue,
        ROUND(SUM(profit), 2) AS profit,
        COUNT(DISTINCT order_id) AS orders,
        SUM(quantity) AS units_sold
    FROM orders
    GROUP BY order_year_month, order_year, order_month
)
SELECT
    year_month,
    order_year,
    order_month,
    revenue,
    profit,
    orders,
    units_sold,
    ROUND(profit * 100.0 / NULLIF(revenue, 0), 2) AS profit_margin_pct,
    ROUND(revenue / NULLIF(orders, 0), 2) AS aov,
    ROUND(
        (revenue - LAG(revenue) OVER (ORDER BY year_month)) * 100.0
        / NULLIF(LAG(revenue) OVER (ORDER BY year_month), 0),
        2
    ) AS mom_growth_pct
FROM monthly
ORDER BY year_month;
