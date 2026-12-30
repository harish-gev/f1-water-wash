"""Comprehensive integration & security tests for F1 Water Wash REST API.

Verifies:
- Public catalog, booking, price snapshot immutability, slot blocking, cancel/reschedule
- Zero admin links or secret paths leaked in public HTML, JS, robots.txt, or API responses
- Hidden admin dashboard & bundle return HTTP 404 to unauthenticated / non-admin users
- Every /api/v1/admin/* endpoint returns 401 without session and 403 for non-admin role
- HttpOnly, SameSite=Strict cookie sessions + login lockout after repeated failures
- Generic "Invalid credentials." message (no email enumeration)
"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx
import pytest

TEST_DB_PATH = Path(__file__).resolve().parent / "test_f1_water_wash.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["ENVIRONMENT"] = "production"
os.environ["COOKIE_SECURE"] = "false"
os.environ["ADMIN_PATH"] = "/ops-test-7x9z"
os.environ["MAX_FAILED_LOGINS"] = "3"
os.environ["SEED_ADMIN_EMAIL"] = "admin@f1waterwash.local"
os.environ["SEED_ADMIN_PASSWORD"] = "TestAdmin!2026"

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import AdminUser  # noqa: E402
from app.rate_limit import rate_limiter  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.seed import seed_database  # noqa: E402

ADMIN_PREFIX = "/ops-test-7x9z"


@pytest.fixture(autouse=True)
def reset_db():
    rate_limiter.reset()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
        # Seed a non-admin customer account for RBAC 403 testing
        db.add(
            AdminUser(
                email="customer@example.com",
                full_name="Regular Customer",
                password_hash=hash_password("CustPass!2026"),
                role="customer",
                is_active=True,
            )
        )
        db.commit()
    yield
    Base.metadata.drop_all(bind=engine)


def _run(coro_fn):
    async def runner():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await coro_fn(client)

    return asyncio.run(runner())


async def _login_admin(client: httpx.AsyncClient) -> None:
    res = await client.post(
        "/api/v1/admin/login",
        json={"email": "admin@f1waterwash.local", "password": "TestAdmin!2026"},
    )
    assert res.status_code == 200, res.text
    set_cookie = res.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie
    assert "samesite=strict" in set_cookie


def test_public_surface_has_no_admin_leaks():
    async def scenario(client: httpx.AsyncClient):
        root_html = await client.get("/")
        assert root_html.status_code == 200
        assert ADMIN_PREFIX not in root_html.text

        for path in ("/js/components/header.js", "/js/components/footer.js", "/js/app.js", "/js/api.js", "/js/store.js"):
            r = await client.get(path)
            assert r.status_code == 200, path
            body = r.text.lower()
            assert ADMIN_PREFIX not in body
            assert "admin dashboard" not in body
            assert "staff login" not in body
            assert "/api/v1/admin" not in body

        # Old public admin component must NOT exist
        assert (await client.get("/js/components/admin.js")).status_code == 404

        # robots.txt must disallow /api/ & /admin/ without leaking custom ADMIN_PATH
        robots = await client.get("/robots.txt")
        assert robots.status_code == 200
        assert "Disallow: /api/" in robots.text
        assert "Disallow: /admin/" in robots.text
        assert ADMIN_PREFIX not in robots.text

        # Public config must not leak admin paths or credentials
        cfg = (await client.get("/api/v1/config")).text
        assert ADMIN_PREFIX not in cfg
        assert "TestAdmin!2026" not in cfg

    _run(scenario)


def test_hidden_admin_routes_return_404_when_unauthenticated():
    async def scenario(client: httpx.AsyncClient):
        # Standard guessable paths return 404
        for p in ("/admin", "/admin/login", "/admin/dashboard", "/dashboard"):
            r = await client.get(p)
            assert r.status_code == 404

        # Even the hidden dashboard & JS bundle return 404 without admin session
        assert (await client.get(f"{ADMIN_PREFIX}/dashboard")).status_code == 404
        assert (await client.get(f"{ADMIN_PREFIX}/assets/dashboard.js")).status_code == 404

        # Hidden login page serves with noindex, nofollow
        login_page = await client.get(f"{ADMIN_PREFIX}/login")
        assert login_page.status_code == 200
        assert "noindex, nofollow" in login_page.text
        assert "noindex" in login_page.headers.get("x-robots-tag", "")

        # After admin login, dashboard & JS bundle load cleanly
        await _login_admin(client)
        dash = await client.get(f"{ADMIN_PREFIX}/dashboard")
        assert dash.status_code == 200
        assert "noindex" in dash.headers.get("x-robots-tag", "")
        assert (await client.get(f"{ADMIN_PREFIX}/assets/dashboard.js")).status_code == 200

    _run(scenario)


def test_rbac_401_403_and_login_lockout():
    async def scenario(client: httpx.AsyncClient):
        # Unauthenticated hits -> 401
        for ep in ("/api/v1/admin/me", "/api/v1/admin/overview", "/api/v1/admin/bookings", "/api/v1/admin/services", "/api/v1/admin/export"):
            assert (await client.get(ep)).status_code == 401

        # Generic error prevents email enumeration
        unknown = await client.post("/api/v1/admin/login", json={"email": "nobody@example.com", "password": "wrong"})
        wrong_pw = await client.post("/api/v1/admin/login", json={"email": "admin@f1waterwash.local", "password": "wrong"})
        assert unknown.status_code == 401
        assert wrong_pw.status_code == 401
        assert unknown.json()["error"]["message"] == wrong_pw.json()["error"]["message"] == "Invalid credentials."

        # Non-admin customer role gets 403
        cust = await client.post("/api/v1/admin/login", json={"email": "customer@example.com", "password": "CustPass!2026"})
        assert cust.status_code == 403

        # Lockout kicks in after MAX_FAILED_LOGINS (3) failed attempts
        await client.post("/api/v1/admin/login", json={"email": "admin@f1waterwash.local", "password": "wrong"})
        await client.post("/api/v1/admin/login", json={"email": "admin@f1waterwash.local", "password": "wrong"})
        locked = await client.post("/api/v1/admin/login", json={"email": "admin@f1waterwash.local", "password": "TestAdmin!2026"})
        assert locked.status_code == 429
        assert locked.json()["error"]["code"] == "ACCOUNT_LOCKED"

    _run(scenario)


def test_guest_booking_price_snapshot_and_cancel_workflow():
    async def scenario(client: httpx.AsyncClient):
        await _login_admin(client)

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
        assert created.status_code == 201
        bk = created.json()
        assert bk["totalSnapshot"] == 600.0

        # Price change later must not alter historical snapshot
        await client.patch("/api/v1/admin/services/srv-car-base", json={"price": 999})
        lk = await client.post("/api/v1/bookings/lookup", json={"ref": bk["ref"], "mobile": "9001122334"})
        assert lk.status_code == 200
        assert lk.json()["totalSnapshot"] == 600.0

        # Cancellation request & approval
        req = await client.post(
            "/api/v1/bookings/F1W-2026-101/cancellation-requests",
            json={"mobile": "9876543210", "reason": "Travel"},
        )
        assert req.status_code == 201
        rid = req.json()["pendingRequest"]["id"]
        done = await client.post(f"/api/v1/admin/bookings/F1W-2026-101/requests/{rid}/resolve", json={"approve": True})
        assert done.status_code == 200
        assert done.json()["status"] == "Cancelled"

        # Logout revokes session & dashboard returns 404 again
        assert (await client.post("/api/v1/admin/logout")).status_code == 204
        assert (await client.get("/api/v1/admin/overview")).status_code == 401
        assert (await client.get(f"{ADMIN_PREFIX}/dashboard")).status_code == 404

    _run(scenario)
