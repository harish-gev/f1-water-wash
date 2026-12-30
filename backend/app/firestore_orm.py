"""Firestore-backed SQLAlchemy-compatible session shim.

The existing routers, security helpers, and seed script use a small subset of
SQLAlchemy's Session/select API. This module implements that subset directly on
Cloud Firestore so the same business logic runs on either backend:

    DATA_BACKEND=sql        -> SQLAlchemy + PostgreSQL/SQLite (default locally)
    DATA_BACKEND=firestore  -> Cloud Firestore (Firebase)

Firestore collections mirror __tablename__. Booking relations are stored in
subcollections: bookings/{id}/items, bookings/{id}/requests, bookings/{id}/payment.
Decimal values are stored as strings (Firestore has no Decimal type) and dates as
ISO strings so ordering and comparisons remain deterministic.
"""
from __future__ import annotations

import operator
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, Optional

from sqlalchemy import Date, DateTime, Float, Integer, Numeric, Boolean, inspect
from sqlalchemy.sql import operators as sa_ops

from .firebase import get_firestore

_SUBCOLLECTIONS = {
    "BookingItem": ("bookings", "items", "booking_id"),
    "CancellationRequest": ("bookings", "requests", "booking_id"),
    "Payment": ("bookings", "payment", "booking_id"),
}
_BOOKING_RELATIONS = {"BookingItem": "items", "CancellationRequest": "requests", "Payment": "payment"}


def _is_desc(spec: Any) -> bool:
    return getattr(getattr(spec, "modifier", None), "__name__", "") == "desc_op"


def _column_key(col: Any) -> str:
    return getattr(col, "key", None) or getattr(col, "name", "")


def _expr_to_predicate(expr: Any):
    """Translate a SQLAlchemy BinaryExpression into (column, op, normalized value)."""
    if not hasattr(expr, "left") or not hasattr(expr, "operator"):
        raise ValueError(f"Unsupported Firestore query expression: {expr!r}")
    col = _column_key(expr.left)
    op_name = expr.operator.__name__
    rhs = expr.right
    if op_name == "in_op":
        values = getattr(rhs, "value", rhs)
        return (col, "in_", list(values))
    rhs_type = type(rhs).__name__
    if rhs_type == "True_":
        value = True
    elif rhs_type == "False_":
        value = False
    elif rhs_type == "Null":
        value = None
    else:
        value = getattr(rhs, "value", rhs)
    if op_name in ("eq", "is_"):
        return (col, "eq", value)
    if op_name in ("ne", "is_not"):
        return (col, "ne", value)
    raise ValueError(f"Unsupported Firestore operator: {op_name}")


class _Result:
    def __init__(self, rows: list[Any]):
        self._rows = rows

    def scalar_one_or_none(self) -> Any:
        if len(self._rows) == 0:
            return None
        if len(self._rows) > 1:
            raise ValueError("Multiple rows returned where one was expected")
        return self._rows[0]

    def scalar_one(self) -> Any:
        if len(self._rows) != 1:
            raise ValueError(f"Expected exactly one row, got {len(self._rows)}")
        return self._rows[0]

    def scalar(self) -> Any:
        return self._rows[0] if self._rows else None

    def first(self) -> Any:
        return self._rows[0] if self._rows else None

    def scalars(self) -> "_Result":
        return self

    def all(self) -> list[Any]:
        return list(self._rows)


class Query:
    """Minimal chainable select()/where()/order_by()/limit() query for Firestore."""

    def __init__(self, entity: Any):
        self.entity = entity
        self.conditions: list[tuple[str, str, Any]] = []
        self.order_specs: list[tuple[str, bool]] = []
        self.row_limit: Optional[int] = None

    def where(self, *exprs: Any) -> "Query":
        for expr in exprs:
            self.conditions.append(_expr_to_predicate(expr))
        return self

    def order_by(self, *specs: Any) -> "Query":
        for spec in specs:
            self.order_specs.append((_column_key(getattr(spec, "element", spec)), _is_desc(spec)))
        return self

    def limit(self, n: int) -> "Query":
        self.row_limit = n
        return self

    def options(self, *_args: Any) -> "Query":
        return self

    @property
    def model_class(self) -> Optional[type]:
        return self.entity if isinstance(self.entity, type) else None

    @property
    def scalar_column(self) -> Optional[str]:
        return None if isinstance(self.entity, type) else _column_key(self.entity)


def select(entity: Any) -> Query:
    return Query(entity)


def desc(column: Any) -> Any:
    from sqlalchemy import desc as sa_desc

    return sa_desc(column)


def selectinload(_attr: Any) -> Any:
    return None


def _pk_column(model: type) -> str:
    return next(c.key for c in model.__table__.primary_key.columns)


def _columns(model: type) -> dict[str, Any]:
    return {c.key: c for c in model.__table__.columns}


def _serialize_value(col: Any, value: Any) -> Any:
    if value is None:
        return None
    if isinstance(col.type, Numeric):
        return str(Decimal(str(value)))
    if isinstance(col.type, (DateTime, Date)):
        if isinstance(value, (datetime, date)):
            return value.isoformat()
        return str(value)
    if isinstance(col.type, Boolean):
        return bool(value)
    if isinstance(col.type, Integer):
        return int(value)
    if isinstance(col.type, Float):
        return float(value)
    return value


def _deserialize_value(col: Any, value: Any) -> Any:
    if value is None:
        return None
    if isinstance(col.type, Numeric):
        return Decimal(str(value))
    if isinstance(col.type, DateTime):
        if isinstance(value, datetime):
            return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        dt = datetime.fromisoformat(str(value))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    if isinstance(col.type, Date):
        return value if isinstance(value, date) else date.fromisoformat(str(value))
    if isinstance(col.type, Boolean):
        return bool(value)
    if isinstance(col.type, Integer):
        return int(value)
    if isinstance(col.type, Float):
        return float(value)
    return value


def _apply_column_defaults(obj: Any) -> None:
    """Mirror SQLAlchemy INSERT/UPDATE defaults that would be applied on flush."""
    for name, col in _columns(type(obj)).items():
        if getattr(obj, name, None) is None and col.default is not None:
            default = col.default
            setattr(obj, name, default.arg if not callable(default.arg) else default.arg(None))


def _doc_to_dict(doc: Any) -> dict[str, Any]:
    """Convert a Firestore document snapshot to plain values."""
    data = doc.to_dict() or {}
    return {k: v.to_pydatetime() if hasattr(v, "to_pydatetime") else v for k, v in data.items()}


def _collection_path(obj: Any) -> tuple[str, str]:
    """Return (collection_id, document_id) for an ORM instance."""
    model = type(obj)
    cols = _columns(model)
    pk = _pk_column(model)
    pk_val = getattr(obj, pk, None)
    if pk_val is None and pk in cols and cols[pk].default is not None:
        default = cols[pk].default
        pk_val = default.arg if not callable(default.arg) else default.arg(None)
        setattr(obj, pk, pk_val)
    if pk_val is None:
        raise ValueError(f"Missing primary key {pk} on {model.__name__}")
    doc_id = str(pk_val)
    parent_name = model.__name__
    if parent_name in _SUBCOLLECTIONS:
        root, sub, parent_fk = _SUBCOLLECTIONS[parent_name]
        parent_id = getattr(obj, parent_fk, None)
        if not parent_id:
            raise ValueError(f"Missing {parent_fk} on {parent_name}")
        return (f"{root}/{parent_id}/{sub}", doc_id)
    return (model.__tablename__, doc_id)


def _collection_ref_for(db_client: Any, path: str):
    """Resolve a (possibly nested) Firestore collection path like 'bookings/{id}/items'."""
    parts = path.split("/")
    ref = db_client.collection(parts[0])
    idx = 1
    while idx < len(parts) - 1:
        ref = ref.document(parts[idx]).collection(parts[idx + 1])
        idx += 2
    return ref


def _doc_ref_for(db_client: Any, obj: Any):
    path, doc_id = _collection_path(obj)
    return _collection_ref_for(db_client, path).document(doc_id)


def _to_document(obj: Any) -> dict[str, Any]:
    _apply_column_defaults(obj)
    cols = _columns(type(obj))
    return {name: _serialize_value(col, getattr(obj, name, None)) for name, col in cols.items()}


def _snapshot(obj: Any) -> tuple[Any, ...]:
    return tuple(getattr(obj, name, None) for name in _columns(type(obj)))


class FirestoreSession:
    """Drop-in replacement for a SQLAlchemy Session backed by Firestore."""

    def __init__(self, client: Any = None):
        self.client = client or get_firestore()
        self._objects: dict[tuple[str, str], Any] = {}
        self._snapshots: dict[tuple[str, str], tuple] = {}
        self._new: set[tuple[str, str]] = set()
        self._deleted: list[tuple[str, str]] = []

    @staticmethod
    def _key(obj: Any) -> tuple[str, str]:
        path, doc_id = _collection_path(obj)
        return (path, doc_id)

    def _hydrate(self, model: type, data: dict[str, Any]) -> Any:
        cols = _columns(model)
        obj = model()
        values = {name: _deserialize_value(col, data[name]) for name, col in cols.items() if name in data}
        for name, value in values.items():
            setattr(obj, name, value)
        key = self._key(obj)
        existing = self._objects.get(key)
        if existing is not None:
            # Identity map: refresh the tracked instance instead of shadowing it,
            # otherwise pending in-memory edits would be overwritten on flush.
            for name, value in values.items():
                setattr(existing, name, value)
            obj = existing
        else:
            self._objects[key] = obj
        self._snapshots[key] = _snapshot(obj)
        if model.__name__ == "Booking":
            self._attach_booking_relations(obj)
        return obj

    def _attach_booking_relations(self, booking: Any) -> None:
        from .models import BookingItem, CancellationRequest, Payment

        bid = booking.id
        items = _collection_ref_for(self.client, f"bookings/{bid}/items").stream()
        booking.items = [
            self._hydrate(BookingItem, {**_doc_to_dict(d), "booking_id": bid}) for d in items
        ]
        reqs = _collection_ref_for(self.client, f"bookings/{bid}/requests").stream()
        booking.requests = [
            self._hydrate(CancellationRequest, {**_doc_to_dict(d), "booking_id": bid}) for d in reqs
        ]
        pay_rows = list(_collection_ref_for(self.client, f"bookings/{bid}/payment").stream())
        booking.payment = (
            self._hydrate(Payment, {**_doc_to_dict(pay_rows[0]), "booking_id": bid})
            if pay_rows
            else None
        )

    def add(self, obj: Any) -> None:
        key = self._key(obj)
        self._objects[key] = obj
        self._new.add(key)
        self._snapshots[key] = _snapshot(obj)

    def delete(self, obj: Any) -> None:
        key = self._key(obj)
        self._objects.pop(key, None)
        self._snapshots.pop(key, None)
        self._new.discard(key)
        self._deleted.append(key)

    def get(self, model: type, pk: Any) -> Any:
        if pk is None:
            return None
        key = (model.__tablename__, str(pk))
        if key in self._objects and key not in self._deleted:
            return self._objects[key]
        doc = _collection_ref_for(self.client, model.__tablename__).document(str(pk)).get()
        if not doc.exists:
            return None
        return self._hydrate(model, _doc_to_dict(doc))

    def execute(self, query: Query) -> _Result:
        model = query.model_class
        cols = _columns(model) if model else {}
        rows = _collection_ref_for(self.client, model.__tablename__ if model else "").stream()
        records: list[dict[str, Any]] = [_doc_to_dict(d) for d in rows]

        normalized: list[tuple[str, str, Any]] = []
        for name, op, value in query.conditions:
            col = cols.get(name)
            if op == "in_":
                norm = [_serialize_value(col, v) if col is not None else v for v in value]
            else:
                norm = _serialize_value(col, value) if col is not None else value
            normalized.append((name, op, norm))

        filtered = []
        for rec in records:
            ok = True
            for name, op, expected in normalized:
                actual = rec.get(name)
                if op == "eq":
                    ok = actual == expected
                elif op == "ne":
                    ok = actual != expected
                elif op == "in_":
                    ok = actual in expected
                if not ok:
                    break
            if ok:
                filtered.append(rec)

        for name, is_desc in reversed(query.order_specs):
            filtered.sort(key=lambda r: (r.get(name) is None, r.get(name)), reverse=is_desc)

        if query.row_limit is not None:
            filtered = filtered[: query.row_limit]

        if query.scalar_column:
            col = cols.get(query.scalar_column)
            return _Result([_deserialize_value(col, r.get(query.scalar_column)) for r in filtered])
        return _Result([self._hydrate(model, r) for r in filtered])

    def flush(self) -> None:
        """Write pending new/changed documents so subsequent reads see them."""
        for key in list(self._new) + list(self._objects.keys()):
            obj = self._objects.get(key)
            if obj is None:
                continue
            _doc_ref_for(self.client, obj).set(_to_document(obj))
            self._snapshots[key] = _snapshot(obj)
        self._new.clear()

    def commit(self) -> None:
        self.flush()
        for key in self._deleted:
            path, doc_id = key
            _collection_ref_for(self.client, path).document(doc_id).delete()
        self._deleted.clear()

    def refresh(self, obj: Any) -> None:
        ref = _doc_ref_for(self.client, obj)
        doc = ref.get()
        if not doc.exists:
            return
        data = _doc_to_dict(doc)
        for name, col in _columns(type(obj)).items():
            if name in data:
                setattr(obj, name, _deserialize_value(col, data[name]))
        key = self._key(obj)
        self._snapshots[key] = _snapshot(obj)
        if type(obj).__name__ == "Booking":
            self._attach_booking_relations(obj)

    def rollback(self) -> None:
        for key, snap in self._snapshots.items():
            obj = self._objects.get(key)
            if obj is None:
                continue
            for name, value in zip(_columns(type(obj)), snap):
                setattr(obj, name, value)
        self._new.clear()
        self._deleted.clear()

    def close(self) -> None:
        self._objects.clear()
        self._snapshots.clear()

    def __enter__(self) -> "FirestoreSession":
        return self

    def __exit__(self, *_exc: Any) -> None:
        self.close()
