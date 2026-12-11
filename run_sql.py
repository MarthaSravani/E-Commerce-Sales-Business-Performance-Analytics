import sqlite3
from pathlib import Path

con = sqlite3.connect("data/olist.db")
sql = Path("sql/analysis.sql").read_text(encoding="utf-8-sig")

for statement in filter(str.strip, sql.split(";")):
    cur = con.execute(statement)
    if cur.description:
        print("\n" + statement.strip().splitlines()[0])
        print(*[c[0] for c in cur.description], sep=" | ")
        for row in cur:
            print(*row, sep=" | ")

con.close()
