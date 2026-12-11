import csv
import sqlite3
from pathlib import Path

con = sqlite3.connect("data/olist.db")

for file in Path("data/raw").glob("*.csv"):
    table = file.stem.replace("olist_", "").replace("_dataset", "")
    with open(file, encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        header = next(reader)
        rows = [[value or None for value in row] for row in reader]

    cols = ", ".join(f'"{c}"' for c in header)
    marks = ", ".join("?" * len(header))
    con.execute(f'DROP TABLE IF EXISTS "{table}"')
    con.execute(f'CREATE TABLE "{table}" ({cols})')
    con.executemany(f'INSERT INTO "{table}" VALUES ({marks})', rows)
    con.commit()
    print(table, "rows:", len(rows), "columns:", len(header))

con.close()