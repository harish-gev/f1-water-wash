"""Backend-agnostic query helpers selected by DATA_BACKEND env var.

Routers import select/desc/selectinload from here so the same business logic runs
against either SQLAlchemy (PostgreSQL/SQLite) or the Firestore session shim.
Resolution is dynamic so tests can switch backends at runtime.
"""
from __future__ import annotations

from typing import Any

from .config import settings


def select(entity: Any) -> Any:
    if settings.data_backend == "firestore":
        from .firestore_orm import select as fs_select

        return fs_select(entity)
    from sqlalchemy import select as sa_select

    return sa_select(entity)


def desc(column: Any) -> Any:
    from sqlalchemy import desc as sa_desc

    return sa_desc(column)


def selectinload(attr: Any) -> Any:
    if settings.data_backend == "firestore":
        return None
    from sqlalchemy.orm import selectinload as sa_selectinload

    return sa_selectinload(attr)


__all__ = ["select", "desc", "selectinload"]
