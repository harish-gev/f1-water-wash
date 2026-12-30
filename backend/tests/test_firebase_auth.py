"""Tests for the Firebase Auth login/session flow (mocked Admin SDK)."""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import httpx
import pytest

TEST_DB_PATH = Path(__file__).resolve().parent / "test_f1_firebase_auth.db"
os.environ.setdefault("DATABASE_URL", f"sqlite:///{TEST_DB_PATH.as_posix()}")
os.environ.setdefault("ENVIRONMENT", "production")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("ADMIN_PATH", "/ops-test-7x9z")

from app import routers, security  # noqa: E402
from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402
from app.rate_limit import rate_limiter  # noqa: E402
from app.seed import seed_database  # noqa: E402

COOKIE_VALUE = "mocked-firebase-session-cookie"


@pytest.fixture(autouse=True)
def firebase_auth_mode():
    rate_limiter.reset()
    original = settings.auth_backend
    object.__setattr__(settings, "auth_backend", "firebase")
    try:
        with patch.object(routers.admin, "verify_id_token", return_value={
            "email": settings.seed_admin_email,
            "admin": True,
        }), patch.object(security, "create_session_cookie", return_value=COOKIE_VALUE), patch.object(
            security, "verify_session_cookie", return_value={"email": settings.seed_admin_email}
        ):
            # Seed the SQL admin record (Firebase Auth user provisioning is mocked separately).
            prev = settings.auth_backend
            object.__setattr__(settings, "auth_backend", "sql")
            from app.database import Base, SessionLocal, engine

            Base.metadata.create_all(bind=engine)
            with SessionLocal() as db:
                seed_database(db)
            object.__setattr__(settings, "auth_backend", prev)
            yield
    finally:
        object.__setattr__(settings, "auth_backend", original)
        rate_limiter.reset()
        if TEST_DB_PATH.exists():
            TEST_DB_PATH.unlink(missing_ok=True)


def test_firebase_id_token_exchanges_for_httponly_session_cookie():
    async def scenario():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://testserver") as client:
            res = await client.post("/api/v1/admin/login", json={"idToken": "valid-firebase-id-token"})
            assert res.status_code == 200, res.text
            assert res.json()["admin"]["email"] == settings.seed_admin_email
            cookie = res.cookies.get(settings.session_cookie_name)
            assert cookie == COOKIE_VALUE
            assert "httponly" in res.headers.get("set-cookie", "").lower()
            assert (await client.get("/api/v1/admin/overview")).status_code == 200
            assert (await client.get(f"{settings.admin_path}/dashboard")).status_code == 200
            assert (await client.post("/api/v1/admin/logout")).status_code == 204
            assert (await client.get("/api/v1/admin/overview")).status_code == 401

    asyncio.run(scenario())


def test_hidden_login_page_embeds_public_firebase_web_config():
    async def scenario():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://testserver") as client:
            object.__setattr__(settings, "firebase_api_key", "public-web-key")
            object.__setattr__(settings, "firebase_project_id", "f1-demo-project")
            try:
                res = await client.get(f"{settings.admin_path}/login")
            finally:
                object.__setattr__(settings, "firebase_api_key", "")
                object.__setattr__(settings, "firebase_project_id", "")
            assert res.status_code == 200
            assert '"apiKey": "public-web-key"' in res.text
            assert '"projectId": "f1-demo-project"' in res.text
            assert "__FIREBASE_WEB_CONFIG__" not in res.text

    asyncio.run(scenario())
