"""Global filter resolution and period-aligned comparison helpers."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any


@dataclass
class FilterParams:
    date_range: str = "all"
    start_date: str | None = None
    end_date: str | None = None
    region: str = "All"
    segment: str = "All"
    category: str = "All"
    sub_category: str = "All"


DATE_PRESETS: dict[str, tuple[str, str, str, str, str]] = {
    # preset: (start, end, prev_start, prev_end, comparison_label)
    "fy2026": ("2026-01-01", "2026-12-31", "2025-01-01", "2025-12-31", "vs FY 2025"),
    "fy2025": ("2025-01-01", "2025-12-31", "2024-01-01", "2024-12-31", "vs FY 2024"),
    "fy2024": ("2024-01-01", "2024-12-31", "2023-01-01", "2023-12-31", "vs FY 2023"),
    "fy2023": ("2023-01-01", "2023-12-31", "2022-01-01", "2022-12-31", "No prior year"),
    "q4_2026": ("2026-10-01", "2026-12-31", "2025-10-01", "2025-12-31", "vs Q4 2025"),
}


def resolve_date_bounds(f: FilterParams) -> tuple[str | None, str | None, str | None, str | None, str]:
    """
    Returns (cur_start, cur_end, prev_start, prev_end, comparison_label).
    When date_range == 'all', current aggregates cover all 2023-2026 while
    YoY comparison compares latest full year (FY 2026) vs prior year (FY 2025).
    """
    dr = (f.date_range or "all").lower()
    if dr in DATE_PRESETS:
        return DATE_PRESETS[dr]

    if dr == "custom" and f.start_date and f.end_date:
        try:
            d1 = date.fromisoformat(f.start_date)
            d2 = date.fromisoformat(f.end_date)
            if d2 >= d1:
                span = (d2 - d1).days + 1
                prev_end = d1 - timedelta(days=1)
                prev_start = prev_end - timedelta(days=span - 1)
                return (
                    d1.isoformat(),
                    d2.isoformat(),
                    prev_start.isoformat(),
                    prev_end.isoformat(),
                    f"vs prior {span}d",
                )
        except ValueError:
            pass

    return (None, None, "2025-01-01", "2025-12-31", "2026 vs 2025 YoY")


def build_where_clause(
    f: FilterParams,
    alias: str = "",
    include_date: bool = True,
    override_start: str | None = None,
    override_end: str | None = None,
) -> tuple[str, dict[str, Any]]:
    prefix = f"{alias}." if alias else ""
    clauses: list[str] = []
    params: dict[str, Any] = {}

    if include_date:
        cur_start, cur_end, _, _, _ = resolve_date_bounds(f)
        start_val = override_start if override_start is not None else cur_start
        end_val = override_end if override_end is not None else cur_end
        if start_val:
            clauses.append(f"{prefix}order_date >= :start_date")
            params["start_date"] = start_val
        if end_val:
            clauses.append(f"{prefix}order_date <= :end_date")
            params["end_date"] = end_val

    if f.region and f.region.lower() != "all":
        clauses.append(f"{prefix}region = :region")
        params["region"] = f.region

    if f.segment and f.segment.lower() != "all":
        clauses.append(f"{prefix}segment = :segment")
        params["segment"] = f.segment

    if f.category and f.category.lower() != "all":
        clauses.append(f"{prefix}category = :category")
        params["category"] = f.category

    if f.sub_category and f.sub_category.lower() != "all":
        clauses.append(f"{prefix}sub_category = :sub_category")
        params["sub_category"] = f.sub_category

    where_sql = ("WHERE " + " AND ".join(clauses)) if clauses else ""
    return where_sql, params


def pct_delta(current: float | int | None, previous: float | int | None) -> float | None:
    if current is None or previous is None or previous == 0:
        return None
    return round(((float(current) - float(previous)) / abs(float(previous))) * 100.0, 1)
