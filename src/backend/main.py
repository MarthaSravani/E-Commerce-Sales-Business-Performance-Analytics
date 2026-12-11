"""
NEXUS BI - FastAPI Analytics Backend.

Provides real SQLite-backed business intelligence endpoints for all 10 NEXUS BI screens,
period-aligned comparisons, safe read-only SQL execution, data quality monitoring, and
CSV/Excel/PDF report generation.
"""

from __future__ import annotations

import json
import re
import statistics
import time
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from src.pipeline.etl import run_pipeline

from .database import (
    DB_PATH,
    EXCEL_DIR,
    PROJECT_ROOT,
    REPORTS_DIR,
    SQL_QUERIES_DIR,
    execute_readonly_sql,
    fetch_all,
    fetch_one,
)
from .exports import generate_csv_bytes, generate_excel_bytes, generate_pdf_bytes
from .filters import FilterParams, build_where_clause, pct_delta, resolve_date_bounds

QUALITY_REPORT_FILE = REPORTS_DIR / "data_quality_report.json"

app = FastAPI(
    title="NEXUS BI Analytics API",
    description=(
        "E-Commerce Sales & Business Performance Analytics API powered by "
        "Sample Superstore (Fictional Sample Retail Data), SQLite, and SQLAlchemy."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_filters(
    date_range: str = Query("all"),
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    region: str = Query("All"),
    segment: str = Query("All"),
    category: str = Query("All"),
    sub_category: str = Query("All"),
) -> FilterParams:
    return FilterParams(
        date_range=date_range,
        start_date=start_date,
        end_date=end_date,
        region=region,
        segment=segment,
        category=category,
        sub_category=sub_category,
    )


def _aggregate_kpis(where_sql: str, params: dict[str, Any]) -> dict[str, Any]:
    row = fetch_one(
        f"""
        SELECT
            COUNT(*) AS line_items,
            COUNT(DISTINCT order_id) AS orders,
            COUNT(DISTINCT customer_id) AS customers,
            COUNT(DISTINCT product_id) AS products,
            COALESCE(SUM(quantity), 0) AS units_sold,
            ROUND(COALESCE(SUM(sales), 0), 2) AS revenue,
            ROUND(COALESCE(SUM(profit), 0), 2) AS profit,
            ROUND(COALESCE(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 0), 2) AS profit_margin_pct,
            ROUND(COALESCE(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 0), 2) AS aov,
            ROUND(COALESCE(AVG(shipping_days), 0), 2) AS avg_shipping_days,
            ROUND(COALESCE(AVG(discount) * 100.0, 0), 2) AS avg_discount_pct,
            COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) AS returned_orders,
            ROUND(
                COALESCE(COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0
                / NULLIF(COUNT(DISTINCT order_id), 0), 0),
                2
            ) AS return_rate_pct
        FROM orders
        {where_sql}
        """,
        params,
    )
    return row


def _period_comparison(f: FilterParams) -> tuple[dict[str, Any], dict[str, Any], str]:
    cur_where, cur_params = build_where_clause(f)
    cur = _aggregate_kpis(cur_where, cur_params)

    cur_start, cur_end, prev_start, prev_end, comp_label = resolve_date_bounds(f)
    if f.date_range.lower() == "all":
        # Compare FY 2026 vs FY 2025 under active non-date filters
        base_cur_where, base_cur_params = build_where_clause(
            f, override_start="2026-01-01", override_end="2026-12-31"
        )
        base_prev_where, base_prev_params = build_where_clause(
            f, override_start="2025-01-01", override_end="2025-12-31"
        )
        c_cmp = _aggregate_kpis(base_cur_where, base_cur_params)
        p_cmp = _aggregate_kpis(base_prev_where, base_prev_params)
    else:
        c_cmp = cur
        if prev_start and prev_end and f.date_range.lower() != "fy2023":
            prev_where, prev_params = build_where_clause(
                f, override_start=prev_start, override_end=prev_end
            )
            p_cmp = _aggregate_kpis(prev_where, prev_params)
        else:
            p_cmp = {}

    deltas = {
        "revenue_pct": pct_delta(c_cmp.get("revenue"), p_cmp.get("revenue")),
        "profit_pct": pct_delta(c_cmp.get("profit"), p_cmp.get("profit")),
        "orders_pct": pct_delta(c_cmp.get("orders"), p_cmp.get("orders")),
        "customers_pct": pct_delta(c_cmp.get("customers"), p_cmp.get("customers")),
        "aov_pct": pct_delta(c_cmp.get("aov"), p_cmp.get("aov")),
        "margin_pts": (
            round(float(c_cmp["profit_margin_pct"]) - float(p_cmp["profit_margin_pct"]), 2)
            if p_cmp.get("profit_margin_pct") is not None
            else None
        ),
        "prev_revenue": p_cmp.get("revenue"),
        "prev_profit": p_cmp.get("profit"),
        "prev_orders": p_cmp.get("orders"),
        "prev_aov": p_cmp.get("aov"),
    }
    return cur, deltas, comp_label


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "NEXUS BI Analytics API",
        "status": "running",
        "frontend_url": "http://127.0.0.1:5173",
        "api_docs": "http://127.0.0.1:8000/docs",
        "health": "http://127.0.0.1:8000/api/health",
    }


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    stats = fetch_one(
        """
        SELECT COUNT(*) AS row_count,
               COUNT(DISTINCT order_id) AS order_count,
               MIN(order_date) AS min_date,
               MAX(order_date) AS max_date
        FROM orders
        """
    )
    return {
        "status": "ok",
        "dataset_label": "Sample Superstore (Fictional Sample Retail Data)",
        "database": str(DB_PATH.relative_to(PROJECT_ROOT)),
        **stats,
    }


@app.get("/api/filters/options")
def filter_options() -> dict[str, Any]:
    regions = [r["region"] for r in fetch_all("SELECT DISTINCT region FROM orders ORDER BY region")]
    segments = [r["segment"] for r in fetch_all("SELECT DISTINCT segment FROM orders ORDER BY segment")]
    categories = [r["category"] for r in fetch_all("SELECT DISTINCT category FROM orders ORDER BY category")]
    subcategories = fetch_all(
        "SELECT DISTINCT category, sub_category FROM orders ORDER BY category, sub_category"
    )
    ship_modes = [r["ship_mode"] for r in fetch_all("SELECT DISTINCT ship_mode FROM orders ORDER BY ship_mode")]
    years = [r["order_year"] for r in fetch_all("SELECT DISTINCT order_year FROM orders ORDER BY order_year")]
    bounds = fetch_one("SELECT MIN(order_date) AS min_date, MAX(order_date) AS max_date FROM orders")
    return {
        "regions": regions,
        "segments": segments,
        "categories": categories,
        "subcategories": subcategories,
        "ship_modes": ship_modes,
        "years": years,
        "date_bounds": bounds,
    }


@app.get("/api/overview")
def executive_overview(f: FilterParams = Depends(get_filters)) -> dict[str, Any]:
    kpis, deltas, comparison_label = _period_comparison(f)
    where_sql, params = build_where_clause(f)

    monthly_trend = fetch_all(
        f"""
        SELECT order_year_month AS period,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY order_year_month
        ORDER BY order_year_month
        """,
        params,
    )

    categories = fetch_all(
        f"""
        SELECT category,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY category
        ORDER BY revenue DESC
        """,
        params,
    )
    total_rev = sum(c["revenue"] for c in categories) or 1.0
    for c in categories:
        c["share_pct"] = round(c["revenue"] * 100.0 / total_rev, 1)

    regions = fetch_all(
        f"""
        SELECT region,
               MAX(regional_manager) AS regional_manager,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(shipping_days), 2) AS avg_shipping_days
        FROM orders {where_sql}
        GROUP BY region
        ORDER BY revenue DESC
        """,
        params,
    )

    top_products = fetch_all(
        f"""
        SELECT product_id, product_name, category, sub_category,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY product_id, product_name, category, sub_category
        ORDER BY revenue DESC
        LIMIT 5
        """,
        params,
    )

    loss_subcategories = fetch_all(
        f"""
        SELECT sub_category, category,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(AVG(discount) * 100.0, 1) AS avg_discount_pct
        FROM orders {where_sql}
        GROUP BY sub_category, category
        HAVING SUM(profit) < 0
        ORDER BY profit ASC
        """,
        params,
    )

    alerts: list[dict[str, str]] = []
    for ls in loss_subcategories[:3]:
        alerts.append(
            {
                "severity": "warning",
                "title": f"Negative Margin Subcategory: {ls['sub_category']}",
                "detail": f"${ls['profit']:,.2f} net profit at {ls['avg_discount_pct']}% avg discount",
            }
        )
    if (kpis.get("return_rate_pct") or 0) > 0:
        alerts.append(
            {
                "severity": "info",
                "title": f"{kpis['returned_orders']} Returned Orders ({kpis['return_rate_pct']}%)",
                "detail": "Inspect regional return drivers in Regional Analysis.",
            }
        )

    return {
        "kpis": kpis,
        "deltas": deltas,
        "comparison_label": comparison_label,
        "monthly_trend": monthly_trend,
        "categories": categories,
        "regions": regions,
        "top_products": top_products,
        "alerts": alerts,
    }


@app.get("/api/sales")
def sales_analytics(
    granularity: str = Query("monthly", pattern="^(monthly|quarterly|yearly)$"),
    f: FilterParams = Depends(get_filters),
) -> dict[str, Any]:
    kpis, deltas, comparison_label = _period_comparison(f)
    where_sql, params = build_where_clause(f)

    # Order-level totals for median AOV
    order_totals = fetch_all(
        f"SELECT order_id, SUM(sales) AS order_sales FROM orders {where_sql} GROUP BY order_id",
        params,
    )
    median_aov = round(statistics.median([r["order_sales"] for r in order_totals]), 2) if order_totals else 0.0

    # Peak month in filtered slice
    monthly_rows = fetch_all(
        f"""
        SELECT order_year_month AS year_month, order_year, order_month,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               COUNT(DISTINCT order_id) AS orders
        FROM orders {where_sql}
        GROUP BY order_year_month, order_year, order_month
        ORDER BY order_year_month
        """,
        params,
    )

    peak_month: dict[str, Any] = {}
    if monthly_rows:
        best_idx = max(range(len(monthly_rows)), key=lambda idx: monthly_rows[idx]["revenue"])
        best = monthly_rows[best_idx]
        prev = monthly_rows[best_idx - 1] if best_idx > 0 else None
        mom = pct_delta(best["revenue"], prev["revenue"]) if prev else None
        peak_month = {
            "year_month": best["year_month"],
            "revenue": best["revenue"],
            "prev_year_month": prev["year_month"] if prev else None,
            "prev_revenue": prev["revenue"] if prev else None,
            "mom_growth_pct": mom,
        }

    # Granularity time-series
    if granularity == "yearly":
        series = fetch_all(
            f"""
            SELECT CAST(order_year AS TEXT) AS period,
                   ROUND(SUM(sales), 2) AS revenue,
                   ROUND(SUM(profit), 2) AS profit,
                   COUNT(DISTINCT order_id) AS orders,
                   ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov
            FROM orders {where_sql}
            GROUP BY order_year ORDER BY order_year
            """,
            params,
        )
    elif granularity == "quarterly":
        series = fetch_all(
            f"""
            SELECT order_year_quarter AS period,
                   ROUND(SUM(sales), 2) AS revenue,
                   ROUND(SUM(profit), 2) AS profit,
                   COUNT(DISTINCT order_id) AS orders,
                   ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov
            FROM orders {where_sql}
            GROUP BY order_year_quarter, order_year, order_quarter
            ORDER BY order_year, order_quarter
            """,
            params,
        )
    else:
        series = [
            {
                "period": r["year_month"],
                "revenue": r["revenue"],
                "profit": r["profit"],
                "orders": r["orders"],
                "aov": round(r["revenue"] / r["orders"], 2) if r["orders"] else 0.0,
            }
            for r in monthly_rows
        ]

    # YoY monthly trajectory (current focus year vs prior year, respecting non-date filters)
    focus_year = 2026
    if f.date_range.lower() in ("fy2025", "fy2024", "fy2023"):
        focus_year = int(f.date_range[2:])
    prior_year = focus_year - 1

    non_date_where, non_date_params = build_where_clause(f, include_date=False)
    extra_connector = "AND" if non_date_where else "WHERE"
    yoy_rows = fetch_all(
        f"""
        SELECT order_month,
               ROUND(SUM(CASE WHEN order_year = :focus_year THEN sales ELSE 0 END), 2) AS current_year_revenue,
               ROUND(SUM(CASE WHEN order_year = :prior_year THEN sales ELSE 0 END), 2) AS prior_year_revenue
        FROM orders
        {non_date_where} {extra_connector} order_year IN (:focus_year, :prior_year)
        GROUP BY order_month
        ORDER BY order_month
        """,
        {**non_date_params, "focus_year": focus_year, "prior_year": prior_year},
    )
    month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    yoy_map = {r["order_month"]: r for r in yoy_rows}
    yoy_comparison = [
        {
            "month": month_names[m - 1],
            "month_num": m,
            "current_revenue": yoy_map.get(m, {}).get("current_year_revenue", 0.0),
            "prior_revenue": yoy_map.get(m, {}).get("prior_year_revenue", 0.0),
        }
        for m in range(1, 13)
    ]

    # Sales by Customer Segment
    segments = fetch_all(
        f"""
        SELECT segment,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(DISTINCT customer_id) AS customers,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY segment ORDER BY revenue DESC
        """,
        params,
    )
    seg_total = sum(s["revenue"] for s in segments) or 1.0
    for s in segments:
        s["share_pct"] = round(s["revenue"] * 100.0 / seg_total, 1)

    # Top Subcategories
    subcategories = fetch_all(
        f"""
        SELECT sub_category, category,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY sub_category, category
        ORDER BY revenue DESC
        LIMIT 8
        """,
        params,
    )

    # Quarterly AOV & YoY table
    q_all = fetch_all(
        f"""
        SELECT order_year_quarter AS year_quarter,
               order_year, order_quarter,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov
        FROM orders {non_date_where}
        GROUP BY order_year_quarter, order_year, order_quarter
        ORDER BY order_year, order_quarter
        """,
        non_date_params,
    )
    q_lookup = {(r["order_year"], r["order_quarter"]): r["revenue"] for r in q_all}
    quarterly_table = []
    for r in q_all:
        if f.date_range.lower().startswith("fy") and r["order_year"] != focus_year:
            continue
        prev_rev = q_lookup.get((r["order_year"] - 1, r["order_quarter"]))
        quarterly_table.append(
            {
                **r,
                "yoy_pct": pct_delta(r["revenue"], prev_rev),
            }
        )
    if f.date_range.lower() == "all":
        # Show latest 8 quarters in compact table (or all 16 sorted desc)
        quarterly_table = quarterly_table[-8:]

    return {
        "kpis": {**kpis, "median_aov": median_aov},
        "deltas": deltas,
        "comparison_label": comparison_label,
        "peak_month": peak_month,
        "granularity": granularity,
        "time_series": series,
        "yoy_years": {"current": focus_year, "prior": prior_year},
        "yoy_comparison": yoy_comparison,
        "segments": segments,
        "subcategories": subcategories,
        "quarterly_table": quarterly_table,
    }


@app.get("/api/products")
def product_performance(
    search: str = Query(""),
    sort_by: str = Query("revenue"),
    sort_dir: str = Query("desc"),
    f: FilterParams = Depends(get_filters),
) -> dict[str, Any]:
    where_sql, params = build_where_clause(f)
    kpis = _aggregate_kpis(where_sql, params)

    subcategories = fetch_all(
        f"""
        SELECT category, sub_category,
               COUNT(DISTINCT product_id) AS sku_count,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(discount) * 100.0, 2) AS avg_discount_pct,
               SUM(CASE WHEN profit < 0 THEN 1 ELSE 0 END) AS loss_lines
        FROM orders {where_sql}
        GROUP BY category, sub_category
        ORDER BY revenue DESC
        """,
        params,
    )

    discount_impact = fetch_all(
        f"""
        SELECT discount_band,
               COUNT(*) AS line_items,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(AVG(discount) * 100.0, 1) AS avg_discount_pct,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(SUM(CASE WHEN profit < 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) AS loss_rate_pct
        FROM orders {where_sql}
        GROUP BY discount_band
        ORDER BY avg_discount_pct ASC
        """,
        params,
    )

    allowed_sorts = {
        "revenue": "revenue",
        "profit": "profit",
        "margin_pct": "margin_pct",
        "units_sold": "units_sold",
        "orders": "orders",
        "avg_discount_pct": "avg_discount_pct",
        "product_name": "product_name",
    }
    sort_col = allowed_sorts.get(sort_by, "revenue")
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"

    search_clause = ""
    if search.strip():
        connector = "AND" if where_sql else "WHERE"
        search_clause = f"{connector} (LOWER(product_name) LIKE :q OR LOWER(sub_category) LIKE :q OR LOWER(product_id) LIKE :q)"
        params["q"] = f"%{search.strip().lower()}%"

    products = fetch_all(
        f"""
        SELECT product_id, product_name, category, sub_category,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(discount) * 100.0, 1) AS avg_discount_pct
        FROM orders
        {where_sql} {search_clause}
        GROUP BY product_id, product_name, category, sub_category
        ORDER BY {sort_col} {direction}
        LIMIT 50
        """,
        params,
    )

    loss_products = fetch_all(
        f"""
        SELECT product_id, product_name, category, sub_category,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(discount) * 100.0, 1) AS avg_discount_pct
        FROM orders
        {where_sql}
        GROUP BY product_id, product_name, category, sub_category
        HAVING SUM(profit) < 0
        ORDER BY profit ASC
        LIMIT 15
        """,
        build_where_clause(f)[1],
    )

    sku_stats = fetch_one(
        f"""
        SELECT COUNT(*) AS total_skus,
               SUM(CASE WHEN total_profit > 0 THEN 1 ELSE 0 END) AS profitable_skus,
               SUM(CASE WHEN total_profit < 0 THEN 1 ELSE 0 END) AS loss_skus
        FROM (
            SELECT product_id, SUM(profit) AS total_profit
            FROM orders {where_sql}
            GROUP BY product_id
        )
        """,
        build_where_clause(f)[1],
    )

    return {
        "kpis": {**kpis, **sku_stats},
        "subcategories": subcategories,
        "discount_impact": discount_impact,
        "products": products,
        "loss_products": loss_products,
    }


@app.get("/api/regional")
def regional_analysis(f: FilterParams = Depends(get_filters)) -> dict[str, Any]:
    where_sql, params = build_where_clause(f)
    kpis = _aggregate_kpis(where_sql, params)

    regions = fetch_all(
        f"""
        SELECT region,
               MAX(regional_manager) AS regional_manager,
               COUNT(DISTINCT state) AS states_count,
               COUNT(DISTINCT city) AS cities_count,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(DISTINCT customer_id) AS customers,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT order_id), 0), 2) AS aov,
               ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
               ROUND(
                   COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0
                   / NULLIF(COUNT(DISTINCT order_id), 0),
                   2
               ) AS return_rate_pct
        FROM orders {where_sql}
        GROUP BY region
        ORDER BY revenue DESC
        """,
        params,
    )

    states = fetch_all(
        f"""
        SELECT state, country, region,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(DISTINCT customer_id) AS customers,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
               ROUND(
                   COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0
                   / NULLIF(COUNT(DISTINCT order_id), 0),
                   2
               ) AS return_rate_pct
        FROM orders {where_sql}
        GROUP BY state, country, region
        ORDER BY revenue DESC
        """,
        params,
    )

    cities = fetch_all(
        f"""
        SELECT city, state, region,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct
        FROM orders {where_sql}
        GROUP BY city, state, region
        ORDER BY revenue DESC
        LIMIT 15
        """,
        params,
    )

    region_category = fetch_all(
        f"""
        SELECT region, category,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit
        FROM orders {where_sql}
        GROUP BY region, category
        ORDER BY region, category
        """,
        params,
    )

    return {
        "kpis": kpis,
        "regions": regions,
        "states": states,
        "top_cities": cities,
        "region_category": region_category,
    }


@app.get("/api/customers")
def customer_intelligence(
    search: str = Query(""),
    rfm_segment: str = Query("All"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=5, le=100),
    f: FilterParams = Depends(get_filters),
) -> dict[str, Any]:
    where_sql, params = build_where_clause(f)
    kpis = _aggregate_kpis(where_sql, params)

    segments = fetch_all(
        f"""
        SELECT segment,
               COUNT(DISTINCT customer_id) AS customers,
               COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(SUM(profit) * 100.0 / NULLIF(SUM(sales), 0), 2) AS margin_pct,
               ROUND(SUM(sales) / NULLIF(COUNT(DISTINCT customer_id), 0), 2) AS ltv
        FROM orders {where_sql}
        GROUP BY segment
        ORDER BY revenue DESC
        """,
        params,
    )

    # Full RFM calculation across filtered slice
    rfm_all = fetch_all(
        f"""
        WITH ref_date AS (
            SELECT COALESCE(MAX(order_date), '2026-12-30') AS max_date FROM orders {where_sql}
        ),
        cm AS (
            SELECT customer_id,
                   MAX(customer_name) AS customer_name,
                   MAX(segment) AS segment,
                   MAX(region) AS region,
                   CAST(julianday((SELECT max_date FROM ref_date)) - julianday(MAX(order_date)) AS INTEGER) AS recency_days,
                   COUNT(DISTINCT order_id) AS frequency,
                   ROUND(SUM(sales), 2) AS monetary,
                   ROUND(SUM(profit), 2) AS total_profit,
                   MAX(order_date) AS last_order_date
            FROM orders {where_sql}
            GROUP BY customer_id
        ),
        scored AS (
            SELECT *,
                   NTILE(5) OVER (ORDER BY recency_days DESC) AS r_score,
                   NTILE(5) OVER (ORDER BY frequency ASC) AS f_score,
                   NTILE(5) OVER (ORDER BY monetary ASC) AS m_score
            FROM cm
        )
        SELECT *,
               (r_score + f_score + m_score) AS rfm_total,
               CASE
                   WHEN r_score >= 4 AND f_score >= 4 AND m_score >= 4 THEN 'Champions'
                   WHEN r_score >= 3 AND f_score >= 3 THEN 'Loyal Customers'
                   WHEN r_score >= 4 AND f_score <= 2 THEN 'Recent Customers'
                   WHEN r_score <= 2 AND f_score >= 3 THEN 'At Risk'
                   WHEN r_score <= 2 AND f_score <= 2 AND m_score >= 3 THEN 'Needs Attention'
                   ELSE 'Hibernating'
               END AS rfm_segment
        FROM scored
        ORDER BY monetary DESC
        """,
        params,
    )

    total_customers = len(rfm_all)
    repeat_customers = sum(1 for c in rfm_all if c["frequency"] > 1)
    repeat_rate_pct = round(repeat_customers * 100.0 / total_customers, 1) if total_customers else 0.0
    avg_ltv = round(sum(c["monetary"] for c in rfm_all) / total_customers, 2) if total_customers else 0.0
    avg_orders_per_customer = round(sum(c["frequency"] for c in rfm_all) / total_customers, 2) if total_customers else 0.0

    # RFM group summary
    rfm_summary_map: dict[str, dict[str, Any]] = {}
    for c in rfm_all:
        seg_name = c["rfm_segment"]
        if seg_name not in rfm_summary_map:
            rfm_summary_map[seg_name] = {
                "rfm_segment": seg_name,
                "customers": 0,
                "revenue": 0.0,
                "profit": 0.0,
                "total_frequency": 0,
            }
        b = rfm_summary_map[seg_name]
        b["customers"] += 1
        b["revenue"] += c["monetary"]
        b["profit"] += c["total_profit"]
        b["total_frequency"] += c["frequency"]

    rfm_summary = []
    for b in rfm_summary_map.values():
        cnt = b["customers"] or 1
        rfm_summary.append(
            {
                "rfm_segment": b["rfm_segment"],
                "customers": b["customers"],
                "share_pct": round(b["customers"] * 100.0 / (total_customers or 1), 1),
                "revenue": round(b["revenue"], 2),
                "profit": round(b["profit"], 2),
                "avg_ltv": round(b["revenue"] / cnt, 2),
                "avg_frequency": round(b["total_frequency"] / cnt, 2),
            }
        )
    rfm_summary.sort(key=lambda x: x["revenue"], reverse=True)

    # Filter customers for table
    filtered = rfm_all
    if rfm_segment and rfm_segment.lower() != "all":
        filtered = [c for c in filtered if c["rfm_segment"].lower() == rfm_segment.lower()]
    if search.strip():
        q = search.strip().lower()
        filtered = [
            c
            for c in filtered
            if q in c["customer_name"].lower() or q in c["customer_id"].lower() or q in c["region"].lower()
        ]

    total_filtered = len(filtered)
    start_idx = (page - 1) * page_size
    page_items = filtered[start_idx : start_idx + page_size]

    return {
        "kpis": {
            **kpis,
            "repeat_customers": repeat_customers,
            "repeat_rate_pct": repeat_rate_pct,
            "avg_ltv": avg_ltv,
            "avg_orders_per_customer": avg_orders_per_customer,
        },
        "segments": segments,
        "rfm_summary": rfm_summary,
        "customers": page_items,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_filtered,
            "total_pages": max(1, (total_filtered + page_size - 1) // page_size),
        },
    }


@app.get("/api/customers/{customer_id}")
def customer_detail(customer_id: str) -> dict[str, Any]:
    summary = fetch_one(
        """
        SELECT customer_id, MAX(customer_name) AS customer_name, MAX(segment) AS segment,
               COUNT(DISTINCT order_id) AS orders,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS total_revenue,
               ROUND(SUM(profit), 2) AS total_profit,
               MIN(order_date) AS first_order_date,
               MAX(order_date) AS last_order_date
        FROM orders
        WHERE customer_id = :cid
        GROUP BY customer_id
        """,
        {"cid": customer_id},
    )
    if not summary:
        raise HTTPException(status_code=404, detail="Customer not found")

    orders = fetch_all(
        """
        SELECT order_id, order_date, ship_date, ship_mode, shipping_days,
               region, state, city,
               COUNT(*) AS line_items,
               ROUND(SUM(sales), 2) AS sales,
               ROUND(SUM(profit), 2) AS profit,
               MAX(is_returned) AS is_returned
        FROM orders
        WHERE customer_id = :cid
        GROUP BY order_id, order_date, ship_date, ship_mode, shipping_days, region, state, city
        ORDER BY order_date DESC
        """,
        {"cid": customer_id},
    )
    return {"customer": summary, "orders": orders}


@app.get("/api/shipping")
def shipping_analytics(
    ship_mode: str = Query("All"),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=5, le=100),
    f: FilterParams = Depends(get_filters),
) -> dict[str, Any]:
    where_sql, params = build_where_clause(f)
    kpis = _aggregate_kpis(where_sql, params)

    speed_stats = fetch_one(
        f"""
        SELECT COUNT(*) AS total_lines,
               SUM(CASE WHEN shipping_days <= 2 THEN 1 ELSE 0 END) AS fast_lines,
               SUM(CASE WHEN shipping_days > 5 THEN 1 ELSE 0 END) AS slow_lines,
               ROUND(SUM(CASE WHEN shipping_days <= 2 THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0), 1) AS fast_pct,
               ROUND(SUM(CASE WHEN shipping_days > 5 THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(*), 0), 1) AS slow_pct
        FROM orders {where_sql}
        """,
        params,
    )

    ship_modes = fetch_all(
        f"""
        SELECT ship_mode,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(*) AS line_items,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               ROUND(AVG(shipping_days), 2) AS avg_shipping_days,
               MIN(shipping_days) AS min_days,
               MAX(shipping_days) AS max_days,
               ROUND(
                   COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0
                   / NULLIF(COUNT(DISTINCT order_id), 0),
                   2
               ) AS return_rate_pct
        FROM orders {where_sql}
        GROUP BY ship_mode
        ORDER BY orders DESC
        """,
        params,
    )

    distribution = fetch_all(
        f"""
        SELECT shipping_days,
               COUNT(DISTINCT order_id) AS orders,
               COUNT(*) AS line_items
        FROM orders {where_sql}
        GROUP BY shipping_days
        ORDER BY shipping_days
        """,
        params,
    )

    returns_by_category = fetch_all(
        f"""
        SELECT category,
               COUNT(DISTINCT order_id) AS total_orders,
               COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) AS returned_orders,
               ROUND(
                   COUNT(DISTINCT CASE WHEN is_returned = 1 THEN order_id END) * 100.0
                   / NULLIF(COUNT(DISTINCT order_id), 0),
                   2
               ) AS return_rate_pct
        FROM orders {where_sql}
        GROUP BY category
        ORDER BY return_rate_pct DESC
        """,
        params,
    )

    # Order-level paginated table
    extra = ""
    order_params = dict(params)
    if ship_mode and ship_mode.lower() != "all":
        connector = "AND" if where_sql else "WHERE"
        extra = f"{connector} ship_mode = :sm"
        order_params["sm"] = ship_mode

    total_orders = fetch_one(
        f"SELECT COUNT(DISTINCT order_id) AS cnt FROM orders {where_sql} {extra}",
        order_params,
    ).get("cnt", 0)

    offset = (page - 1) * page_size
    orders_list = fetch_all(
        f"""
        SELECT order_id, order_date, ship_date, ship_mode, shipping_days,
               customer_id, customer_name, segment, region, state,
               COUNT(*) AS line_items,
               SUM(quantity) AS units_sold,
               ROUND(SUM(sales), 2) AS revenue,
               ROUND(SUM(profit), 2) AS profit,
               MAX(is_returned) AS is_returned
        FROM orders {where_sql} {extra}
        GROUP BY order_id, order_date, ship_date, ship_mode, shipping_days,
                 customer_id, customer_name, segment, region, state
        ORDER BY order_date DESC
        LIMIT :limit OFFSET :offset
        """,
        {**order_params, "limit": page_size, "offset": offset},
    )

    return {
        "kpis": {**kpis, **speed_stats},
        "ship_modes": ship_modes,
        "distribution": distribution,
        "returns_by_category": returns_by_category,
        "orders": orders_list,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_orders,
            "total_pages": max(1, (total_orders + page_size - 1) // page_size),
        },
    }


@app.get("/api/orders/{order_id}")
def order_detail(order_id: str) -> dict[str, Any]:
    lines = fetch_all(
        """
        SELECT row_id, order_id, order_date, ship_date, ship_mode, shipping_days,
               customer_id, customer_name, segment, country, region, regional_manager,
               state, city, postal_code, product_id, category, sub_category, product_name,
               sales, quantity, discount, profit, profit_margin_pct, is_returned
        FROM orders
        WHERE order_id = :oid
        ORDER BY row_id
        """,
        {"oid": order_id},
    )
    if not lines:
        raise HTTPException(status_code=404, detail="Order not found")
    return {
        "order_id": order_id,
        "header": {
            "order_date": lines[0]["order_date"],
            "ship_date": lines[0]["ship_date"],
            "ship_mode": lines[0]["ship_mode"],
            "shipping_days": lines[0]["shipping_days"],
            "customer_id": lines[0]["customer_id"],
            "customer_name": lines[0]["customer_name"],
            "segment": lines[0]["segment"],
            "region": lines[0]["region"],
            "state": lines[0]["state"],
            "city": lines[0]["city"],
            "is_returned": lines[0]["is_returned"],
            "total_sales": round(sum(l["sales"] for l in lines), 2),
            "total_profit": round(sum(l["profit"] for l in lines), 2),
        },
        "line_items": lines,
    }


@app.get("/api/explorer")
def data_explorer(
    search: str = Query(""),
    ship_mode: str = Query("All"),
    profit_status: str = Query("all"),
    returned_only: bool = Query(False),
    sort_by: str = Query("order_date"),
    sort_dir: str = Query("desc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=10, le=100),
    f: FilterParams = Depends(get_filters),
) -> dict[str, Any]:
    where_sql, params = build_where_clause(f)
    extra_clauses: list[str] = []

    if ship_mode and ship_mode.lower() != "all":
        extra_clauses.append("ship_mode = :ship_mode")
        params["ship_mode"] = ship_mode

    if profit_status == "profitable":
        extra_clauses.append("profit > 0")
    elif profit_status == "loss":
        extra_clauses.append("profit < 0")

    if returned_only:
        extra_clauses.append("is_returned = 1")

    if search.strip():
        extra_clauses.append(
            "(LOWER(order_id) LIKE :q OR LOWER(customer_name) LIKE :q "
            "OR LOWER(product_name) LIKE :q OR LOWER(city) LIKE :q OR LOWER(state) LIKE :q)"
        )
        params["q"] = f"%{search.strip().lower()}%"

    if extra_clauses:
        connector = " AND " if where_sql else "WHERE "
        full_where = f"{where_sql}{connector}{' AND '.join(extra_clauses)}"
    else:
        full_where = where_sql

    allowed_sorts = {
        "row_id": "row_id",
        "order_date": "order_date",
        "order_id": "order_id",
        "customer_name": "customer_name",
        "region": "region",
        "category": "category",
        "sub_category": "sub_category",
        "sales": "sales",
        "quantity": "quantity",
        "discount": "discount",
        "profit": "profit",
        "profit_margin_pct": "profit_margin_pct",
        "shipping_days": "shipping_days",
    }
    sort_col = allowed_sorts.get(sort_by, "order_date")
    direction = "ASC" if sort_dir.lower() == "asc" else "DESC"

    summary = fetch_one(
        f"""
        SELECT COUNT(*) AS total_rows,
               COUNT(DISTINCT order_id) AS distinct_orders,
               ROUND(COALESCE(SUM(sales), 0), 2) AS total_sales,
               ROUND(COALESCE(SUM(profit), 0), 2) AS total_profit,
               ROUND(COALESCE(AVG(profit_margin_pct), 0), 2) AS avg_margin_pct
        FROM orders {full_where}
        """,
        params,
    )

    total_rows = summary.get("total_rows", 0)
    offset = (page - 1) * page_size
    rows = fetch_all(
        f"""
        SELECT row_id, order_id, order_date, ship_date, ship_mode, shipping_days,
               customer_id, customer_name, segment, country, region, state, city,
               product_id, category, sub_category, product_name,
               ROUND(sales, 2) AS sales, quantity, discount,
               ROUND(profit, 2) AS profit, profit_margin_pct, is_returned
        FROM orders {full_where}
        ORDER BY {sort_col} {direction}, row_id ASC
        LIMIT :limit OFFSET :offset
        """,
        {**params, "limit": page_size, "offset": offset},
    )

    return {
        "summary": summary,
        "rows": rows,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total_items": total_rows,
            "total_pages": max(1, (total_rows + page_size - 1) // page_size),
        },
    }


@app.get("/api/sql/presets")
def sql_presets() -> dict[str, Any]:
    presets = []
    if SQL_QUERIES_DIR.exists():
        for p in sorted(SQL_QUERIES_DIR.glob("*.sql")):
            content = p.read_text(encoding="utf-8")
            first_comment = ""
            for line in content.splitlines():
                if line.strip().startswith("--"):
                    first_comment = line.strip().lstrip("- ").strip()
                    if not first_comment.endswith(".sql"):
                        break
            presets.append(
                {
                    "id": p.stem,
                    "filename": p.name,
                    "title": p.stem.replace("_", " ").title(),
                    "description": first_comment,
                    "sql": content,
                }
            )
    return {"presets": presets}


class SqlQueryRequest(BaseModel):
    sql: str = Field(..., min_length=1, max_length=15000)
    max_rows: int = Field(200, ge=1, le=1000)


FORBIDDEN_SQL_PATTERN = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX)\b",
    re.IGNORECASE,
)


def _strip_sql_comments(sql: str) -> str:
    no_block = re.sub(r"/\*.*?\*/", " ", sql, flags=re.DOTALL)
    no_line = re.sub(r"--[^\n]*", " ", no_block)
    return no_line.strip()


@app.post("/api/sql/execute")
def execute_sql(payload: SqlQueryRequest) -> dict[str, Any]:
    cleaned = _strip_sql_comments(payload.sql)
    if not cleaned:
        raise HTTPException(status_code=400, detail="SQL query is empty.")

    # Allow trailing semicolon only
    body = cleaned[:-1].strip() if cleaned.endswith(";") else cleaned
    if ";" in body:
        raise HTTPException(
            status_code=400,
            detail="Only a single read-only SELECT or WITH statement is permitted.",
        )

    upper = body.lstrip().upper()
    if not (upper.startswith("SELECT") or upper.startswith("WITH")):
        raise HTTPException(
            status_code=400,
            detail="Read-only mode: query must begin with SELECT or WITH.",
        )

    match = FORBIDDEN_SQL_PATTERN.search(body)
    if match:
        raise HTTPException(
            status_code=400,
            detail=f"Forbidden SQL keyword detected in read-only mode: {match.group(1).upper()}",
        )

    t0 = time.perf_counter()
    try:
        res = execute_readonly_sql(body, max_rows=payload.max_rows)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"SQL execution error: {exc}") from exc
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    return {**res, "execution_ms": elapsed_ms}


@app.get("/api/quality")
def data_quality() -> dict[str, Any]:
    report: dict[str, Any] = {}
    if QUALITY_REPORT_FILE.exists():
        report = json.loads(QUALITY_REPORT_FILE.read_text(encoding="utf-8"))

    checks = fetch_all("SELECT * FROM data_quality_checks ORDER BY check_id")
    runs = fetch_all("SELECT * FROM pipeline_runs ORDER BY run_timestamp_utc DESC LIMIT 10")
    duplicate_samples = fetch_all(
        """
        SELECT row_id, order_id, order_date, product_id, product_name,
               ROUND(sales, 2) AS sales, quantity, discount, ROUND(profit, 2) AS profit
        FROM orders
        WHERE is_duplicate_order_product = 1
        ORDER BY order_id, product_id, row_id
        LIMIT 30
        """
    )
    country_breakdown = fetch_all(
        """
        SELECT country, COUNT(*) AS line_items, COUNT(DISTINCT order_id) AS orders,
               ROUND(SUM(sales), 2) AS revenue, ROUND(SUM(profit), 2) AS profit
        FROM orders
        GROUP BY country
        """
    )

    return {
        "report": report,
        "checks": checks,
        "pipeline_runs": runs,
        "duplicate_samples": duplicate_samples,
        "country_breakdown": country_breakdown,
    }


@app.post("/api/quality/rerun")
def rerun_pipeline() -> dict[str, Any]:
    summary = run_pipeline()
    return {"status": "ok", "summary": summary}


@app.get("/api/reports/catalog")
def reports_catalog() -> dict[str, Any]:
    files: list[dict[str, Any]] = []
    for folder in (REPORTS_DIR, EXCEL_DIR):
        if folder.exists():
            for p in sorted(folder.iterdir()):
                if p.is_file():
                    files.append(
                        {
                            "name": p.name,
                            "folder": folder.name,
                            "size_bytes": p.stat().st_size,
                        }
                    )
    return {
        "generated_files": files,
        "templates": [
            {
                "id": "executive_pdf",
                "title": "Executive Performance PDF Report",
                "format": "PDF",
                "description": "Board-ready summary with KPIs, Category margin, Regional breakdown, and Discount impact.",
            },
            {
                "id": "executive_excel",
                "title": "Multi-Sheet Executive Excel Workbook",
                "format": "XLSX",
                "description": "Styled Excel workbook with Executive KPIs, Monthly Trend, Subcategories, Regions, and Order Lines.",
            },
            {
                "id": "orders_csv",
                "title": "Filtered Order Lines Dataset",
                "format": "CSV",
                "description": "Cleaned and enriched order lines matching active global filters.",
            },
            {
                "id": "sales_csv",
                "title": "Monthly Sales & AOV Summary",
                "format": "CSV",
                "description": "Monthly revenue, profit, margin, orders, and average order value.",
            },
            {
                "id": "products_csv",
                "title": "Product SKU Performance Table",
                "format": "CSV",
                "description": "All SKUs with revenue, profit, margin %, and average discount.",
            },
            {
                "id": "customers_csv",
                "title": "Customer Lifetime Value & Order Summary",
                "format": "CSV",
                "description": "Customer-level revenue, profit, order frequency, and last order date.",
            },
            {
                "id": "regional_csv",
                "title": "State & Regional Performance Table",
                "format": "CSV",
                "description": "State-by-state revenue, profit, shipping duration, and regional manager mapping.",
            },
        ],
    }


@app.get("/api/exports/csv")
def export_csv(
    dataset: str = Query("orders"),
    f: FilterParams = Depends(get_filters),
) -> StreamingResponse:
    data, filename = generate_csv_bytes(dataset, f)
    return StreamingResponse(
        iter([data]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/exports/excel")
def export_excel(
    save_copy: bool = Query(True),
    f: FilterParams = Depends(get_filters),
) -> StreamingResponse:
    data, filename = generate_excel_bytes(f, save_copy=save_copy)
    return StreamingResponse(
        iter([data]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/exports/pdf")
def export_pdf(
    save_copy: bool = Query(True),
    f: FilterParams = Depends(get_filters),
) -> StreamingResponse:
    data, filename = generate_pdf_bytes(f, save_copy=save_copy)
    return StreamingResponse(
        iter([data]),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
