"""Typed environment configuration for F1 Water Wash backend."""
from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent

load_dotenv(ROOT_DIR / ".env")
load_dotenv(BASE_DIR / ".env")


def _normalize_admin_path(raw: str) -> str:
    cleaned = "/" + raw.strip().strip("/")
    if cleaned in ("/", "/admin", "/login", "/dashboard"):
        raise ValueError("ADMIN_PATH must be a non-obvious custom path (not '/', '/admin', '/login', or '/dashboard').")
    return cleaned


def _default_database_url() -> str:
    env_url = os.getenv("DATABASE_URL", "").strip()
    if env_url:
        # Normalize legacy postgres:// URLs for SQLAlchemy psycopg3
        if env_url.startswith("postgres://"):
            return env_url.replace("postgres://", "postgresql+psycopg://", 1)
        if env_url.startswith("postgresql://") and "+psycopg" not in env_url:
            return env_url.replace("postgresql://", "postgresql+psycopg://", 1)
        return env_url
    # Vercel serverless filesystem is read-only except /tmp
    if os.getenv("VERCEL"):
        return "sqlite:////tmp/f1_water_wash.db"
    return f"sqlite:///{(BASE_DIR / 'f1_water_wash.db').as_posix()}"


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=_default_database_url)
    admin_path: str = field(
        default_factory=lambda: _normalize_admin_path(os.getenv("ADMIN_PATH", "/ops-f1ww-9k4m"))
    )
    session_secret: str = field(
        default_factory=lambda: os.getenv("SESSION_SECRET") or secrets.token_hex(32)
    )
    session_cookie_name: str = "f1ww_session"
    session_ttl_hours: int = field(
        default_factory=lambda: int(os.getenv("SESSION_TTL_HOURS", "8"))
    )
    cookie_secure: bool = field(
        default_factory=lambda: os.getenv(
            "COOKIE_SECURE",
            "true" if (os.getenv("VERCEL") or os.getenv("ENVIRONMENT", "development") == "production") else "false",
        ).lower() == "true"
    )
    max_failed_logins: int = field(
        default_factory=lambda: int(os.getenv("MAX_FAILED_LOGINS", "5"))
    )
    lockout_minutes: int = field(
        default_factory=lambda: int(os.getenv("LOCKOUT_MINUTES", "15"))
    )
    cors_origins: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            o.strip()
            for o in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:8000,http://127.0.0.1:8000",
            ).split(",")
            if o.strip()
        )
    )
    rate_limit_public_rpm: int = field(
        default_factory=lambda: int(os.getenv("RATE_LIMIT_PUBLIC_RPM", "120"))
    )
    rate_limit_write_rpm: int = field(
        default_factory=lambda: int(os.getenv("RATE_LIMIT_WRITE_RPM", "20"))
    )
    rate_limit_login_rpm: int = field(
        default_factory=lambda: int(os.getenv("RATE_LIMIT_LOGIN_RPM", "8"))
    )
    seed_admin_email: str = field(
        default_factory=lambda: os.getenv("SEED_ADMIN_EMAIL", "admin@f1waterwash.local")
    )
    seed_admin_password: str = field(
        default_factory=lambda: os.getenv("SEED_ADMIN_PASSWORD", "ChangeMe!2026")
    )
    seed_admin_name: str = field(
        default_factory=lambda: os.getenv("SEED_ADMIN_NAME", "Site Administrator")
    )
    environment: str = field(
        default_factory=lambda: os.getenv("ENVIRONMENT", "production" if os.getenv("VERCEL") else "development")
    )

    # --- Firebase integration ---
    firebase_project_id: str = field(default_factory=lambda: os.getenv("FIREBASE_PROJECT_ID", "").strip())
    firebase_storage_bucket: str = field(default_factory=lambda: os.getenv("FIREBASE_STORAGE_BUCKET", "").strip())
    firebase_api_key: str = field(default_factory=lambda: os.getenv("FIREBASE_API_KEY", "").strip())
    firebase_auth_domain: str = field(default_factory=lambda: os.getenv("FIREBASE_AUTH_DOMAIN", "").strip())
    firebase_service_account_json: str = field(
        default_factory=lambda: os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
    )
    firebase_auth_issuer: str = field(
        default_factory=lambda: os.getenv(
            "FIREBASE_AUTH_ISSUER",
            "https://securetoken.google.com/" + os.getenv("FIREBASE_PROJECT_ID", "").strip(),
        ).strip()
    )
    data_backend: str = field(
        default_factory=lambda: os.getenv("DATA_BACKEND", "").strip().lower() or (
            "firestore" if _firebase_admin_configured() else "sql"
        )
    )
    auth_backend: str = field(
        default_factory=lambda: os.getenv("AUTH_BACKEND", "").strip().lower() or (
            "firebase" if (_firebase_admin_configured() and os.getenv("FIREBASE_API_KEY", "").strip()) else "sql"
        )
    )

    @property
    def firebase_enabled(self) -> bool:
        return self.data_backend == "firestore" or self.auth_backend == "firebase"

    @property
    def storage_base_url(self) -> str:
        if not self.firebase_storage_bucket:
            return ""
        return f"https://storage.googleapis.com/{self.firebase_storage_bucket}"

    def firebase_web_config(self) -> dict[str, str]:
        """Public Web SDK config safe to embed in the hidden admin login page."""
        return {
            "apiKey": self.firebase_api_key,
            "authDomain": self.firebase_auth_domain or (
                f"{self.firebase_project_id}.firebaseapp.com" if self.firebase_project_id else ""
            ),
            "projectId": self.firebase_project_id,
            "storageBucket": self.firebase_storage_bucket,
        }


def _firebase_admin_configured() -> bool:
    """True when explicit Firebase Admin credentials/project are configured."""
    import os

    return bool(
        os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
        or os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        or os.getenv("FIREBASE_PROJECT_ID", "").strip()
        or os.getenv("K_SERVICE")  # Cloud Run provides ADC automatically
    )


settings = Settings()
