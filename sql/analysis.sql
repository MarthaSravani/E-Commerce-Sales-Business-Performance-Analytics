CREATE TEMP VIEW base AS
SELECT o.*, c.customer_unique_id, c.customer_state
FROM orders o JOIN customers c USING (customer_id)
WHERE o.order_status = 'delivered'
  AND substr(o.order_purchase_timestamp,1,7) BETWEEN '2017-01' AND '2018-08';

-- KPIs
SELECT ROUND(SUM(CAST(i.price AS REAL)),2) AS revenue,
       COUNT(DISTINCT b.order_id) AS orders,
       ROUND(SUM(CAST(i.price AS REAL)) / COUNT(DISTINCT b.order_id),2) AS aov
FROM base b JOIN order_items i USING (order_id);

-- Monthly revenue and growth
WITH m AS (
  SELECT substr(b.order_purchase_timestamp,1,7) AS month,
         SUM(CAST(i.price AS REAL)) AS revenue
  FROM base b JOIN order_items i USING (order_id) GROUP BY 1)
SELECT month, ROUND(revenue,2) AS revenue,
       ROUND(100.0 * (revenue / LAG(revenue) OVER (ORDER BY month) - 1),1) AS growth_pct
FROM m ORDER BY month;

-- Top 10 categories
SELECT COALESCE(t.product_category_name_english, p.product_category_name, 'unknown') AS category,
       ROUND(SUM(CAST(i.price AS REAL)),2) AS revenue
FROM base b JOIN order_items i USING (order_id)
JOIN products p USING (product_id)
LEFT JOIN product_category_name_translation t USING (product_category_name)
GROUP BY 1 ORDER BY 2 DESC LIMIT 10;

-- Top 10 states
SELECT b.customer_state, ROUND(SUM(CAST(i.price AS REAL)),2) AS revenue
FROM base b JOIN order_items i USING (order_id)
GROUP BY 1 ORDER BY 2 DESC LIMIT 10;

-- Late delivery vs review score
WITH r AS (
  SELECT order_id, CAST(review_score AS REAL) AS score,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY review_answer_timestamp DESC) AS rn
  FROM order_reviews)
SELECT CASE WHEN date(b.order_delivered_customer_date) > date(b.order_estimated_delivery_date)
            THEN 'late' ELSE 'on time' END AS delivery,
       COUNT(*) AS reviewed_orders, ROUND(AVG(r.score),2) AS avg_score
FROM base b JOIN r ON r.order_id = b.order_id AND r.rn = 1
WHERE b.order_delivered_customer_date IS NOT NULL
GROUP BY 1;

-- Repeat customers
SELECT COUNT(*) AS customers, SUM(n > 1) AS repeat_customers,
       ROUND(100.0 * SUM(n > 1) / COUNT(*),2) AS repeat_pct
FROM (SELECT customer_unique_id, COUNT(*) AS n FROM base GROUP BY 1);
