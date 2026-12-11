import sqlite3

con = sqlite3.connect("data/olist.db")

checks = {
    "order status": """SELECT order_status, COUNT(*) FROM orders
        GROUP BY 1 ORDER BY 2 DESC""",
    "orders per month": """SELECT substr(order_purchase_timestamp,1,7), COUNT(*)
        FROM orders GROUP BY 1 ORDER BY 1""",
    "delivered but no delivery date": """SELECT COUNT(*) FROM orders
        WHERE order_status='delivered' AND order_delivered_customer_date IS NULL""",
    "customer ids vs people": """SELECT COUNT(customer_id),
        COUNT(DISTINCT customer_unique_id) FROM customers""",
    "orders with more than one review": """SELECT COUNT(*) FROM
        (SELECT order_id FROM order_reviews GROUP BY 1 HAVING COUNT(*) > 1)""",
}

for name, query in checks.items():
    print(f"\n--- {name} ---")
    for row in con.execute(query):
        print(*row, sep=" | ")

con.close()
