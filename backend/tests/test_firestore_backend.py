"""Integration tests for the Firestore data backend using an in-memory Firestore stub."""
from __future__ import annotations

import asyncio
import copy
import os
import sys
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx
import pytest

os.environ.setdefault("ENVIRONMENT", "production")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("ADMIN_PATH", "/ops-test-7x9z")

from app import db_api, database, firestore_orm, seed  # noqa: E402
from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402
from app.rate_limit import rate_limiter  # noqa: E402


class _Snapshot:
    def __init__(self, doc_id: str, data: dict | None):
        self.id = doc_id
        self._data = copy.deepcopy(data) if data is not None else None

    @property
    def exists(self) -> bool:
        return self._data is not None

    def to_dict(self) -> dict | None:
        return copy.deepcopy(self._data)


class _DocumentRef:
    def __init__(self, store: dict, path: str, doc_id: str):
        self._store = store
        self._path = path
        self._id = doc_id

    def collection(self, name: str) -> "_CollectionRef":
        return _CollectionRef(self._store, f"{self._path}/{self._id}/{name}")

    def get(self) -> _Snapshot:
        return _Snapshot(self._id, self._store.get(self._path, {}).get(self._id))

    def set(self, data: dict) -> None:
        self._store.setdefault(self._path, {})[self._id] = copy.deepcopy(data)

    def delete(self) -> None:
        self._store.get(self._path, {}).pop(self._id, None)


class _CollectionRef:
    def __init__(self, store: dict, path: str):
        self._store = store
        self._path = path

    def document(self, doc_id: str | None = None) -> _DocumentRef:
        return _DocumentRef(self._store, self._path, doc_id or "auto")

    def stream(self) -> list[_Snapshot]:
        return [_Snapshot(k, v) for k, v in self._store.get(self._path, {}).items()]


class FakeFirestore:
    """Minimal in-memory Firestore client supporting collections & subcollections."""

    def __init__(self):
        self.data: dict[str, dict[str, dict]] = {}

    def collection(self, name: str) -> _CollectionRef:
        return _CollectionRef(self.data, name)


@pytest.fixture(autouse=True)
def firestore_backend():
    fake = FakeFirestore()
    original = settings.data_backend
    object.__setattr__(settings, "data_backend", "firestore")
    try:
        with patch.object(firestore_orm, "get_firestore", return_value=fake):
            rate_limiter.reset()
            seed.seed_database(firestore_orm.FirestoreSession(fake))
            yield fake
            rate_limiter.reset()
    finally:
        object.__setattr__(settings, "data_backend", original)


def _run(coro_fn):
    async def runner():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await coro_fn(client)

    return asyncio.run(runner())


async def _login_admin(client: httpx.AsyncClient) -> None:
    res = await client.post(
        "/api/v1/admin/login",
        json={"email": settings.seed_admin_email, "password": settings.seed_admin_password},
    )
    assert res.status_code == 200, res.text


def test_firestore_seed_and_public_catalog():
    async def scenario(client: httpx.AsyncClient):
        health = await client.get("/api/v1/health")
        assert health.status_code == 200
        cfg = await client.get("/api/v1/config")
        assert cfg.status_code == 200
        assert "timeSlots" in cfg.json()
        srv = await client.get("/api/v1/services")
        assert srv.status_code == 200
        assert any(s["id"] == "srv-car-base" for s in srv.json()["services"])
        faqs = await client.get("/api/v1/faqs")
        assert len(faqs.json()["faqs"]) >= 8
        gallery = await client.get("/api/v1/gallery")
        assert len(gallery.json()["items"]) >= 6
        look = await client.post(
            "/api/v1/bookings/lookup",
            json={"ref": "F1W-2026-101", "mobile": "9876543210"},
        )
        assert look.status_code == 200, look.text
        assert len(look.json()["servicesSnapshot"]) == 2
        date_iso = (date.today() + timedelta(days=1)).isoformat()
        slots = await client.get(f"/api/v1/slots?date={date_iso}")
        assert slots.status_code == 200
        assert len(slots.json()["slots"]) == 13

    _run(scenario)


def test_firestore_booking_snapshot_and_requests():
    async def scenario(client: httpx.AsyncClient):
        await _login_admin(client)
        assert (await client.get("/api/v1/admin/me")).status_code == 200
        assert (await client.patch("/api/v1/admin/services/srv-car-base", json={"price": 450})).status_code == 200
        assert (await client.patch("/api/v1/admin/services/srv-foam-addon", json={"price": 150})).status_code == 200

        target = (date.today() + timedelta(days=2)).isoformat()
        created = await client.post(
            "/api/v1/bookings",
            json={
                "customerName": "Karthik R",
                "mobile": "9001122334",
                "vehicleType": "car",
                "vehicleModel": "Compact Sedan",
                "serviceIds": ["srv-car-base", "srv-foam-addon"],
                "date": target,
                "timeSlot": "10:00 AM",
                "address": "42 Main Street, Velachery",
                "paymentMethod": "UPI",
                "waterAcknowledged": True,
            },
        )
        assert created.status_code == 201, created.text
        bk = created.json()
        assert bk["totalSnapshot"] == 600.0

        # Later price change must not mutate historical booking snapshot
        assert (await client.patch("/api/v1/admin/services/srv-car-base", json={"price": 999})).status_code == 200
        look = await client.post("/api/v1/bookings/lookup", json={"ref": bk["ref"], "mobile": "9001122334"})
        assert look.status_code == 200
        assert look.json()["totalSnapshot"] == 600.0

        # Slot is now blocked for new bookings (confirmed/pending capacity)
        slots = await client.get(f"/api/v1/slots?date={target}")
        assert next(s for s in slots.json()["slots"] if s["timeSlot"] == "10:00 AM")["status"] == "available"  # pending only

        # Admin confirms booking -> slot becomes booked
        assert (await client.patch(f"/api/v1/admin/bookings/{bk['ref']}", json={"status": "Confirmed"})).status_code == 200
        slots = await client.get(f"/api/v1/slots?date={target}")
        assert next(s for s in slots.json()["slots"] if s["timeSlot"] == "10:00 AM")["status"] == "booked"

        # Customer cancellation request + admin approval
        req = await client.post(
            f"/api/v1/bookings/{bk['ref']}/cancellation-requests",
            json={"mobile": "9001122334", "reason": "Travel"},
        )
        assert req.status_code == 201, req.text
        rid = req.json()["pendingRequest"]["id"]
        done = await client.post(f"/api/v1/admin/bookings/{bk['ref']}/requests/{rid}/resolve", json={"approve": True})
        assert done.status_code == 200, done.text
        assert done.json()["status"] == "Cancelled"

        # Blocked slot toggle, service archive, activity log, export
        assert (await client.post("/api/v1/admin/blocked-slots/toggle", json={"date": target, "timeSlot": "11:00 AM", "reason": "Break"})).status_code == 200
        assert (await client.delete("/api/v1/admin/services/srv-vacuum-addon")).status_code == 200
        assert (await client.get("/api/v1/admin/activity-log")).status_code == 200
        exp = await client.get("/api/v1/admin/export")
        assert exp.status_code == 200
        assert any(b["ref"] == bk["ref"] for b in exp.json()["bookings"])

        assert (await client.post("/api/v1/admin/logout")).status_code == 204
        assert (await client.get("/api/v1/admin/overview")).status_code == 401

    _run(scenario)
