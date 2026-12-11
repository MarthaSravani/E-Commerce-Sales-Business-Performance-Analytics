"""CSV, Excel (.xlsx), and PDF report generators for NEXUS BI."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

from fpdf import FPDF, XPos, YPos
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from .database import EXCEL_DIR, REPORTS_DIR, fetch_all, fetch_one
from .filters import FilterParams, build_where_clause


def generate_csv_bytes(dataset: str, f: FilterParams) -> tuple[bytes, str]:
    where_sql, params = build_where_clause(f)
    ds = dataset.lower()

    if ds == "products":
        sql = f"""
            SELECT product_id, product_name, category, sub_category,
                   COUNT(DISTINCT order_id) AS orders,
                   SUM(quantity) AS units_sold,
                   ROUND(SUM(sales), 2) AS revenue,
                   ROUND(SUM(profit), 2) AS profit,
                   ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
                   ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct
            FROM orders {where_sql}
            GROUP BY product_id, product_name, category, sub_category
            ORDER BY revenue DESC
        """
        filename = "nexus_bi_products_report.csv"
    elif ds == "customers":
        sql = f"""
            SELECT customer_id, MAX(customer_name) AS customer_name, MAX(segment) AS segment,
                   MAX(region) AS primary_region,
                   COUNT(DISTINCT order_id) AS orders,
                   SUM(quantity) AS units_sold,
                   ROUND(SUM(sales), 2) AS total_revenue,
                   ROUND(SUM(profit), 2) AS total_profit,
                   ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
                   MAX(order_date) AS last_order_date
            FROM orders {where_sql}
            GROUP BY customer_id
            ORDER BY total_revenue DESC
        """
        filename = "nexus_bi_customers_report.csv"
    elif ds == "regional":
        sql = f"""
            SELECT region, state, MAX(regional_manager) AS regional_manager,
                   COUNT(DISTINCT order_id) AS orders,
                   COUNT(DISTINCT customer_id) AS customers,
                   ROUND(SUM(sales), 2) AS revenue,
                   ROUND(SUM(profit), 2) AS profit,
                   ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
                   ROUND(AVG(shipping_days), 2) AS avg_shipping_days
            FROM orders {where_sql}
            GROUP BY region, state
            ORDER BY revenue DESC
        """
        filename = "nexus_bi_regional_report.csv"
    elif ds == "sales":
        sql = f"""
            SELECT order_year_month AS year_month,
                   COUNT(DISTINCT order_id) AS orders,
                   SUM(quantity) AS units_sold,
                   ROUND(SUM(sales), 2) AS revenue,
                   ROUND(SUM(profit), 2) AS profit,
                   ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
                   ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov
            FROM orders {where_sql}
            GROUP BY order_year_month
            ORDER BY order_year_month
        """
        filename = "nexus_bi_monthly_sales_report.csv"
    else:
        sql = f"""
            SELECT row_id, order_id, order_date, ship_date, ship_mode, shipping_days,
                   customer_id, customer_name, segment, country, region, regional_manager,
                   state, city, postal_code, product_id, category, sub_category, product_name,
                   sales, quantity, discount, profit, profit_margin_pct, is_returned
            FROM orders {where_sql}
            ORDER BY order_date DESC, row_id ASC
        """
        filename = "nexus_bi_orders_export.csv"

    rows = fetch_all(sql, params)
    buf = io.StringIO()
    if rows:
        writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    else:
        buf.write("No matching records\n")
    return buf.getvalue().encode("utf-8-sig"), filename


def _style_sheet(ws: Any, headers: list[str], rows: list[list[Any]]) -> None:
    navy_fill = PatternFill(start_color="001432", end_color="001432", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    ws.append(headers)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = navy_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")
    for r in rows:
        ws.append(r)
    for col_idx, h in enumerate(headers, start=1):
        max_len = max([len(str(h))] + [len(str(r[col_idx - 1])) for r in rows[:200]])
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 4, 12), 46)
    ws.freeze_panes = "A2"


def generate_excel_bytes(f: FilterParams, save_copy: bool = False) -> tuple[bytes, str]:
    where_sql, params = build_where_clause(f)

    kpis = fetch_one(
        f"""
        SELECT COUNT(*) AS line_items,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(DISTINCT customer_id) AS customers,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS profit_margin_pct,
               ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov,
               ROUND(AVG(shipping_days), 2) AS avg_shipping_days
        FROM orders {where_sql}
        """,
        params,
    )
    monthly = fetch_all(
        f"""
        SELECT order_year_month AS month, COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold, ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY order_year_month ORDER BY order_year_month
        """,
        params,
    )
    subcats = fetch_all(
        f"""
        SELECT category, sub_category, COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold, ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct
        FROM orders {where_sql}
        GROUP BY category, sub_category ORDER BY revenue DESC
        """,
        params,
    )
    regional = fetch_all(
        f"""
        SELECT region, MAX(regional_manager) AS manager, COUNT(DISTINCT state) AS states,
               COUNT(DISTINCT order_id) AS orders, ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(shipping_days), 2) AS avg_ship_days
        FROM orders {where_sql}
        GROUP BY region ORDER BY revenue DESC
        """,
        params,
    )
    orders_sample = fetch_all(
        f"""
        SELECT order_id, order_date, ship_date, ship_mode, customer_name, segment,
               region, state, category, sub_category, product_name,
               ROUND(sales, 2) AS sales, quantity, discount, ROUND(profit, 2) AS profit
        FROM orders {where_sql}
        ORDER BY order_date DESC LIMIT 1000
        """,
        params,
    )

    wb = Workbook()
    ws_kpi = wb.active
    ws_kpi.title = "Executive KPIs"
    kpi_rows = [
        ["Dataset", "Sample Superstore (Fictional Sample Retail Data)"],
        ["Generated At (UTC)", datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")],
        ["Filters", f"date_range={f.date_range}, region={f.region}, segment={f.segment}, category={f.category}"],
        ["Total Revenue ($)", kpis.get("revenue", 0)],
        ["Total Profit ($)", kpis.get("profit", 0)],
        ["Profit Margin (%)", kpis.get("profit_margin_pct", 0)],
        ["Distinct Orders", kpis.get("orders", 0)],
        ["Distinct Customers", kpis.get("customers", 0)],
        ["Units Sold", kpis.get("units_sold", 0)],
        ["Average Order Value ($)", kpis.get("aov", 0)],
        ["Avg Shipping Days", kpis.get("avg_shipping_days", 0)],
    ]
    _style_sheet(ws_kpi, ["Metric", "Value"], kpi_rows)

    ws_m = wb.create_sheet("Monthly Trend")
    _style_sheet(
        ws_m,
        ["Month", "Orders", "Units Sold", "Revenue ($)", "Profit ($)", "Margin (%)"],
        [[r["month"], r["orders"], r["units_sold"], r["revenue"], r["profit"], r["margin_pct"]] for r in monthly],
    )

    ws_s = wb.create_sheet("Category & Subcategory")
    _style_sheet(
        ws_s,
        ["Category", "Sub-Category", "Orders", "Units", "Revenue ($)", "Profit ($)", "Margin (%)", "Avg Discount (%)"],
        [
            [
                r["category"],
                r["sub_category"],
                r["orders"],
                r["units_sold"],
                r["revenue"],
                r["profit"],
                r["margin_pct"],
                r["avg_discount_pct"],
            ]
            for r in subcats
        ],
    )

    ws_r = wb.create_sheet("Regional Performance")
    _style_sheet(
        ws_r,
        ["Region", "Regional Manager", "States", "Orders", "Revenue ($)", "Profit ($)", "Margin (%)", "Avg Ship Days"],
        [
            [r["region"], r["manager"], r["states"], r["orders"], r["revenue"], r["profit"], r["margin_pct"], r["avg_ship_days"]]
            for r in regional
        ],
    )

    ws_o = wb.create_sheet("Order Lines (Top 1000)")
    if orders_sample:
        headers = list(orders_sample[0].keys())
        _style_sheet(ws_o, headers, [[r[h] for h in headers] for r in orders_sample])

    out = io.BytesIO()
    wb.save(out)
    data = out.getvalue()

    if save_copy:
        EXCEL_DIR.mkdir(parents=True, exist_ok=True)
        (EXCEL_DIR / "nexus_bi_executive_workbook.xlsx").write_bytes(data)

    return data, "nexus_bi_executive_workbook.xlsx"


class NexusPDF(FPDF):
    def header(self) -> None:
        self.set_fill_color(0, 20, 50)
        self.rect(0, 0, 210, 22, "F")
        self.set_text_color(255, 255, 255)
        self.set_font("Helvetica", "B", 14)
        self.set_xy(12, 6)
        self.cell(0, 6, "NEXUS BI - Executive Performance Report", new_x=XPos.RIGHT, new_y=YPos.TOP)
        self.set_font("Helvetica", "", 8)
        self.set_xy(12, 13)
        self.cell(0, 5, "Sample Superstore (Fictional Sample Retail Data)", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        self.ln(8)

    def footer(self) -> None:
        self.set_y(-12)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(116, 119, 127)
        self.cell(0, 8, f"NEXUS BI Analytics Platform  |  Page {self.page_no()}", align="C")


def generate_pdf_bytes(f: FilterParams, save_copy: bool = False) -> tuple[bytes, str]:
    where_sql, params = build_where_clause(f)
    kpis = fetch_one(
        f"""
        SELECT COUNT(DISTINCT order_id) AS orders,
               COUNT(DISTINCT customer_id) AS customers,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov,
               ROUND(AVG(shipping_days), 2) AS avg_ship_days
        FROM orders {where_sql}
        """,
        params,
    )
    cats = fetch_all(
        f"""
        SELECT category, COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue, ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY category ORDER BY revenue DESC
        """,
        params,
    )
    regions = fetch_all(
        f"""
        SELECT region, MAX(regional_manager) AS manager,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue, ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY region ORDER BY revenue DESC
        """,
        params,
    )
    discounts = fetch_all(
        f"""
        SELECT discount_band, COUNT(*) AS lines,
               ROUND(SUM(sales), 2) AS revenue, ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY discount_band ORDER BY AVG(discount) ASC
        """,
        params,
    )

    pdf = NexusPDF()
    pdf.set_auto_page_break(auto=True, margin=16)
    pdf.add_page()
    pdf.set_text_color(27, 27, 30)

    pdf.set_font("Helvetica", "", 9)
    pdf.cell(
        0,
        6,
        f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}  |  "
        f"Scope: date={f.date_range}, region={f.region}, segment={f.segment}, category={f.category}",
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )
    pdf.ln(3)

    # KPI Summary
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(0, 20, 50)
    pdf.cell(0, 7, "1. Executive KPI Summary", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_text_color(27, 27, 30)
    pdf.set_font("Helvetica", "", 9)

    kpi_pairs = [
        ("Total Revenue", f"${(kpis.get('revenue') or 0):,.2f}"),
        ("Total Profit", f"${(kpis.get('profit') or 0):,.2f}"),
        ("Profit Margin", f"{(kpis.get('margin_pct') or 0):.2f}%"),
        ("Distinct Orders", f"{(kpis.get('orders') or 0):,}"),
        ("Distinct Customers", f"{(kpis.get('customers') or 0):,}"),
        ("Units Sold", f"{(kpis.get('units_sold') or 0):,}"),
        ("Avg Order Value", f"${(kpis.get('aov') or 0):,.2f}"),
        ("Avg Shipping Days", f"{(kpis.get('avg_ship_days') or 0):.2f} days"),
    ]
    for i in range(0, len(kpi_pairs), 2):
        k1, v1 = kpi_pairs[i]
        k2, v2 = kpi_pairs[i + 1]
        pdf.cell(45, 6, k1 + ":", border=1)
        pdf.cell(48, 6, v1, border=1)
        pdf.cell(45, 6, k2 + ":", border=1)
        pdf.cell(48, 6, v2, border=1, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(5)

    def draw_table(title: str, headers: list[str], widths: list[int], rows: list[list[str]]) -> None:
        pdf.set_font("Helvetica", "B", 11)
        pdf.set_text_color(0, 20, 50)
        pdf.cell(0, 7, title, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_fill_color(245, 243, 246)
        pdf.set_text_color(27, 27, 30)
        pdf.set_font("Helvetica", "B", 9)
        for h, w in zip(headers, widths):
            pdf.cell(w, 6, h, border=1, fill=True)
        pdf.ln()
        pdf.set_font("Helvetica", "", 9)
        for r in rows:
            for val, w in zip(r, widths):
                pdf.cell(w, 6, val, border=1)
            pdf.ln()
        pdf.ln(4)

    draw_table(
        "2. Category Performance",
        ["Category", "Orders", "Revenue", "Profit", "Margin %"],
        [52, 28, 38, 38, 30],
        [
            [
                str(r["category"]),
                f"{r['orders']:,}",
                f"${r['revenue']:,.2f}",
                f"${r['profit']:,.2f}",
                f"{r['margin_pct']:.2f}%",
            ]
            for r in cats
        ],
    )

    draw_table(
        "3. Regional Breakdown",
        ["Region", "Manager", "Orders", "Revenue", "Profit", "Margin %"],
        [28, 42, 24, 34, 32, 26],
        [
            [
                str(r["region"]),
                str(r["manager"]),
                f"{r['orders']:,}",
                f"${r['revenue']:,.2f}",
                f"${r['profit']:,.2f}",
                f"{r['margin_pct']:.2f}%",
            ]
            for r in regions
        ],
    )

    draw_table(
        "4. Discount Impact Analysis",
        ["Discount Band", "Line Items", "Revenue", "Profit", "Margin %"],
        [48, 28, 40, 40, 30],
        [
            [
                str(r["discount_band"]).replace("\u2013", "-"),
                f"{r['lines']:,}",
                f"${r['revenue']:,.2f}",
                f"${r['profit']:,.2f}",
                f"{r['margin_pct']:.2f}%",
            ]
            for r in discounts
        ],
    )

    pdf_bytes = bytes(pdf.output())
    if save_copy:
        REPORTS_DIR.mkdir(parents=True, exist_ok=True)
        (REPORTS_DIR / "nexus_bi_executive_report.pdf").write_bytes(pdf_bytes)
    return pdf_bytes, "nexus_bi_executive_report.pdf"
