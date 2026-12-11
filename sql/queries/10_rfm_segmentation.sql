-- 10_rfm_segmentation.sql
-- RFM (Recency, Frequency, Monetary) customer scoring using NTILE(5)
WITH ref_date AS (
    SELECT MAX(order_date) AS max_date FROM orders
),
customer_metrics AS (
    SELECT
        o.customer_id,
        MAX(o.customer_name) AS customer_name,
        MAX(o.segment) AS segment,
        MAX(o.region) AS primary_region,
        CAST(julianday((SELECT max_date FROM ref_date)) - julianday(MAX(o.order_date)) AS INTEGER) AS recency_days,
        COUNT(DISTINCT o.order_id) AS frequency,
        ROUND(SUM(o.sales), 2) AS monetary,
        ROUND(SUM(o.profit), 2) AS total_profit
    FROM orders o
    GROUP BY o.customer_id
),
rfm_scores AS (
    SELECT
        *,
        NTILE(5) OVER (ORDER BY recency_days DESC) AS r_score,
        NTILE(5) OVER (ORDER BY frequency ASC) AS f_score,
        NTILE(5) OVER (ORDER BY monetary ASC) AS m_score
    FROM customer_metrics
)
SELECT
    customer_id,
    customer_name,
    segment,
    primary_region AS region,
    recency_days,
    frequency,
    monetary,
    total_profit,
    r_score,
    f_score,
    m_score,
    (r_score + f_score + m_score) AS rfm_total,
    CASE
        WHEN r_score >= 4 AND f_score >= 4 AND m_score >= 4 THEN 'Champions'
        WHEN r_score >= 3 AND f_score >= 3 THEN 'Loyal Customers'
        WHEN r_score >= 4 AND f_score <= 2 THEN 'Recent Customers'
        WHEN r_score <= 2 AND f_score >= 3 THEN 'At Risk'
        WHEN r_score <= 2 AND f_score <= 2 AND m_score >= 3 THEN 'Needs Attention'
        ELSE 'Hibernating'
    END AS rfm_segment
FROM rfm_scores
ORDER BY monetary DESC;
