"""Initial normalized schema migration (001).

Revision ID: 001_initial_schema
Revises:
Create Date: 2026-12-29
"""
from __future__ import annotations

from pathlib import Path

from alembic import op
from sqlalchemy import text

from app.database import Base
from app import models  # noqa: F401

revision = "001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        sql_path = Path(__file__).resolve().parents[2] / "migrations" / "001_initial_schema.sql"
        op.execute(text(sql_path.read_text(encoding="utf-8")))
    else:
        Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
