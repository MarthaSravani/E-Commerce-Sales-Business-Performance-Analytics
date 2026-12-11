"""Automated integration and calculation verification suite for NEXUS BI."""

from __future__ import annotations

import json
import sqlite3
import unittest
from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from src.backend.main import app

PROJECT_ROOT = Path(__file__).resolve().parents[1]


class TestNexusBI(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        cls.raw_df = pd.read_excel(PROJECT_ROOT / "data" / "raw" / "sample_-_superstore.xls", sheet_name="Orders")

    def test_01_reconciliation_with_raw_excel(self) -> None:
        r = self.client.get("/api/overview")
        self.assertEqual(r.status_code, 200)
        kpis = r.json()["kpis"]
        self.assertAlmostEqual(kpis["revenue"], round(float(self.raw_df["Sales"].sum()), 2), places=2)
        self.assertAlmostEqual(kpis["profit"], round(float(self.raw_df["Profit"].sum()), 2), places=2)
        self.assertEqual(kpis["orders"], int(self.raw_df["Order ID"].nunique()))
        self.assertEqual(kpis["customers"], int(self.raw_df["Customer ID"].nunique()))
        self.assertEqual(kpis["units_sold"], int(self.raw_df["Quantity"].sum()))
        expected_margin = round(float(self.raw_df["Profit"].sum() / self.raw_df["Sales"].sum() * 100.0), 2)
        self.assertAlmostEqual(kpis["profit_margin_pct"], expected_margin, places=2)
        expected_aov = round(float(self.raw_df["Sales"].sum() / self.raw_df["Order ID"].nunique()), 2)
        self.assertAlmostEqual(kpis["aov"], expected_aov, places=2)

    def test_02_all_sql_analytics_files_execute(self) -> None:
        sql_files = sorted((PROJECT_ROOT / "sql" / "queries").glob("*.sql"))
        self.assertGreaterEqual(len(sql_files), 13)
        with sqlite3.connect(PROJECT_ROOT / "data" / "nexus_bi.db") as conn:
            for p in sql_files:
                rows = conn.execute(p.read_text(encoding="utf-8")).fetchall()
                self.assertGreater(len(rows), 0, f"{p.name} returned 0 rows")

    def test_03_all_endpoints_and_filters(self) -> None:
        paths = [
            "/api/health",
            "/api/filters/options",
            "/api/overview?date_range=fy2026&region=West&segment=Consumer&category=Technology",
            "/api/sales?granularity=monthly",
            "/api/sales?granularity=quarterly&date_range=fy2026",
            "/api/sales?granularity=yearly",
            "/api/products?search=Chair&sort_by=profit&sort_dir=asc",
            "/api/regional?date_range=fy2025",
            "/api/customers?rfm_segment=Champions&page=1",
            "/api/shipping?ship_mode=Standard%20Class",
            "/api/explorer?profit_status=loss&page=1",
            "/api/sql/presets",
            "/api/quality",
            "/api/reports/catalog",
        ]
        for path in paths:
            res = self.client.get(path)
            self.assertEqual(res.status_code, 200, f"Endpoint {path} failed: {res.text}")

    def test_04_drilldowns(self) -> None:
        c_list = self.client.get("/api/customers").json()["customers"]
        cid = c_list[0]["customer_id"]
        cd = self.client.get(f"/api/customers/{cid}")
        self.assertEqual(cd.status_code, 200)
        self.assertGreater(len(cd.json()["orders"]), 0)

        o_list = self.client.get("/api/shipping").json()["orders"]
        oid = o_list[0]["order_id"]
        od = self.client.get(f"/api/orders/{oid}")
        self.assertEqual(od.status_code, 200)
        self.assertGreater(len(od.json()["line_items"]), 0)

    def test_05_sql_sandbox_security(self) -> None:
        ok = self.client.post(
            "/api/sql/execute",
            json={"sql": "WITH s AS (SELECT region, SUM(sales) AS rev FROM orders GROUP BY region) SELECT * FROM s", "max_rows": 10},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["row_count"], 4)

        for dangerous in [
            "DELETE FROM orders",
            "DROP TABLE orders",
            "SELECT 1; DROP TABLE orders",
            "PRAGMA table_info(orders)",
            "UPDATE orders SET sales = 0",
        ]:
            bad = self.client.post("/api/sql/execute", json={"sql": dangerous})
            self.assertEqual(bad.status_code, 400, f"Dangerous query was not rejected: {dangerous}")

    def test_06_exports_csv_excel_pdf(self) -> None:
        for ds in ["orders", "sales", "products", "customers", "regional"]:
            r = self.client.get(f"/api/exports/csv?dataset={ds}")
            self.assertEqual(r.status_code, 200)
            self.assertIn("text/csv", r.headers["content-type"])
            self.assertGreater(len(r.content), 100)

        r_xlsx = self.client.get("/api/exports/excel?save_copy=true")
        self.assertEqual(r_xlsx.status_code, 200)
        self.assertTrue(r_xlsx.content.startswith(b"PK"))

        r_pdf = self.client.get("/api/exports/pdf?save_copy=true")
        self.assertEqual(r_pdf.status_code, 200)
        self.assertTrue(r_pdf.content.startswith(b"%PDF"))

    def test_07_quality_report_file_exists(self) -> None:
        qpath = PROJECT_ROOT / "reports" / "data_quality_report.json"
        self.assertTrue(qpath.exists())
        data = json.loads(qpath.read_text(encoding="utf-8"))
        self.assertEqual(data["row_counts"]["clean_orders"], 10194)


if __name__ == "__main__":
    unittest.main(verbosity=2)
