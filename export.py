import csv
import sqlite3

con = sqlite3.connect("data/olist.db")

con.execute("""CREATE TEMP VIEW base AS
SELECT o.*, c.customer_unique_id, c.customer_state
FROM orders o JOIN customers c USING (customer_id)
WHERE o.order_status = 'delivered'
  AND substr(o.order_purchase_timestamp,1,7) BETWEEN '2017-01' AND '2018-08'""")

queries = {
    "orders": """
WITH r AS (
  SELECT order_id, review_score,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY review_answer_timestamp DESC) AS rn
  FROM order_reviews)
SELECT b.order_id, b.customer_unique_id, b.customer_state,
       date(b.order_purchase_timestamp) AS order_date,
       CASE WHEN b.order_delivered_customer_date IS NULL THEN NULL
            WHEN date(b.order_delivered_customer_date) > date(b.order_estimated_delivery_date)
            THEN 'late' ELSE 'on time' END AS delivery,
       r.review_score
FROM base b LEFT JOIN r ON r.order_id = b.order_id AND r.rn = 1""",
    "sales": """
SELECT i.order_id,
       COALESCE(t.product_category_name_english, p.product_category_name, 'unknown') AS category,
       i.price, i.freight_value
FROM base b JOIN order_items i USING (order_id)
JOIN products p USING (product_id)
LEFT JOIN product_category_name_translation t USING (product_category_name)""",
}

for name, query in queries.items():
    cur = con.execute(query)
    rows = cur.fetchall()
    with open(f"data/clean/{name}.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow([c[0] for c in cur.description])
        writer.writerows(rows)
    print(name, "rows:", len(rows))

con.close()
