"""SQLAlchemy 2.0 engine, session factory, and declarative base."""
from __future__ import annotations

from collections.abc import Generator
from typing import Any

from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import settings


def _make_engine(url: str):
    is_sqlite = url.startswith("sqlite")
    kwargs: dict = {"future": True, "pool_pre_ping": not is_sqlite}
    if is_sqlite:
        kwargs["connect_args"] = {"check_same_thread": False}
    eng = create_engine(url, **kwargs)
    if is_sqlite:
        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
    return eng


engine = _make_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Any, None, None]:
    """Yield a SQLAlchemy Session or a FirestoreSession based on DATA_BACKEND."""
    if settings.data_backend == "firestore":
        from .firestore_orm import FirestoreSession

        db = FirestoreSession()
    else:
        db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_database() -> None:
    """Create SQL tables when using SQL backend; Firestore needs no schema setup."""
    if settings.data_backend != "firestore":
        Base.metadata.create_all(bind=engine)
