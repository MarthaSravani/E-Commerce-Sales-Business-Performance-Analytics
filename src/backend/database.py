"""Database connection helpers using SQLAlchemy and read-only SQLite URI."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DB_PATH = PROJECT_ROOT / "data" / "nexus_bi.db"
SQL_QUERIES_DIR = PROJECT_ROOT / "sql" / "queries"
REPORTS_DIR = PROJECT_ROOT / "reports"
EXCEL_DIR = PROJECT_ROOT / "excel"

_engine: Engine | None = None


def get_engine() -> Engine:
    global _engine
    if _engine is None:
        _engine = create_engine(
            f"sqlite:///{DB_PATH.as_posix()}",
            connect_args={"check_same_thread": False},
            future=True,
        )
    return _engine


def fetch_all(sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    engine = get_engine()
    with engine.connect() as conn:
        result = conn.execute(text(sql), params or {})
        cols = list(result.keys())
        return [dict(zip(cols, row)) for row in result.fetchall()]


def fetch_one(sql: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
    rows = fetch_all(sql, params)
    return rows[0] if rows else {}


def execute_readonly_sql(sql: str, max_rows: int = 500) -> dict[str, Any]:
    """Execute a validated read-only SELECT/WITH query using SQLite URI mode=ro."""
    uri = f"file:{DB_PATH.as_posix()}?mode=ro"
    conn = sqlite3.connect(uri, uri=True, check_same_thread=False)
    try:
        conn.row_factory = sqlite3.Row
        cur = conn.execute(sql)
        cols = [d[0] for d in cur.description] if cur.description else []
        rows = cur.fetchmany(max_rows + 1)
        truncated = len(rows) > max_rows
        if truncated:
            rows = rows[:max_rows]
        data = [dict(r) for r in rows]
        return {
            "columns": cols,
            "rows": data,
            "row_count": len(data),
            "truncated": truncated,
            "max_rows": max_rows,
        }
    finally:
        conn.close()
