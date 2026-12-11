-- 13_window_functions.sql
-- Advanced SQL Window Functions: Cumulative revenue, 3-month rolling avg, and category subcategory ranking
WITH monthly AS (
    SELECT
        order_year_month AS year_month,
        ROUND(SUM(sales), 2) AS monthly_revenue,
        ROUND(SUM(profit), 2) AS monthly_profit
    FROM orders
    GROUP BY order_year_month
)
SELECT
    year_month,
    monthly_revenue,
    monthly_profit,
    ROUND(SUM(monthly_revenue) OVER (ORDER BY year_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS cumulative_revenue,
    ROUND(AVG(monthly_revenue) OVER (ORDER BY year_month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS rolling_3m_avg_revenue,
    ROUND(
        (monthly_revenue - LAG(monthly_revenue) OVER (ORDER BY year_month)) * 100.0
        / NULLIF(LAG(monthly_revenue) OVER (ORDER BY year_month), 0),
        2
    ) AS mom_growth_pct
FROM monthly
ORDER BY year_month;
