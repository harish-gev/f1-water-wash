"""Firebase Admin SDK bootstrap: Firestore, Auth, Storage, and Web SDK config."""
from __future__ import annotations

import json
import os
from typing import Any, Optional

import firebase_admin
from firebase_admin import auth, credentials, firestore, storage

from .config import settings

_INITIALIZED = False
_INIT_ERROR: Optional[str] = None


def firebase_admin_credentials_available() -> bool:
    """True when Admin SDK credentials exist (JSON env, ADC file, or Cloud Run)."""
    return bool(
        settings.firebase_service_account_json
        or os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        or os.getenv("K_SERVICE")  # Cloud Run supplies ADC automatically
    )


def init_firebase() -> bool:
    """Initialize the Firebase Admin app once using explicit JSON or ADC."""
    global _INITIALIZED, _INIT_ERROR
    if _INITIALIZED:
        return True
    if firebase_admin._apps:
        _INITIALIZED = True
        return True
    if not firebase_admin_credentials_available():
        _INIT_ERROR = "No Firebase Admin credentials configured (set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS)."
        return False
    try:
        raw_json = settings.firebase_service_account_json
        cred = credentials.Certificate(json.loads(raw_json)) if raw_json else None
        options: dict[str, Any] = {}
        if settings.firebase_project_id:
            options["projectId"] = settings.firebase_project_id
        if settings.firebase_storage_bucket:
            options["storageBucket"] = settings.firebase_storage_bucket
        firebase_admin.initialize_app(credential=cred, options=options or None)
        _INITIALIZED = True
        return True
    except Exception as exc:  # pragma: no cover - surfaced clearly to caller
        _INIT_ERROR = str(exc)
        return False


def firebase_ready() -> bool:
    return init_firebase()


def get_firestore() -> Any:
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    return firestore.client()


def get_storage_bucket() -> Any:
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    return storage.bucket()


def verify_id_token(id_token: str) -> dict:
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    return auth.verify_id_token(id_token, check_revoked=True)


def create_session_cookie(id_token: str, expires_in_seconds: int) -> str:
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    # Firebase session cookies can be at most 14 days (1209600 seconds).
    return auth.create_session_cookie(id_token, expires_in=min(max(60, expires_in_seconds), 1209600))


def verify_session_cookie(cookie_value: str) -> dict:
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    return auth.verify_session_cookie(cookie_value, check_revoked=True)


def ensure_auth_user(email: str, password: str, display_name: str = "") -> Optional[str]:
    """Create the seeded admin in Firebase Auth if missing; return its UID."""
    if not firebase_ready():
        raise RuntimeError(f"Firebase Admin SDK initialization failed: {_INIT_ERROR}")
    try:
        user = auth.get_user_by_email(email)
        uid = user.uid
    except auth.UserNotFoundError:
        user = auth.create_user(email=email, password=password, display_name=display_name or None)
        uid = user.uid
    claims = dict(user.custom_claims or {})
    if claims.get("admin") is not True:
        claims["admin"] = True
        auth.set_custom_user_claims(uid, claims)
    return uid


def web_config_script() -> str:
    """Safe JSON config for the hidden login page's Firebase Web SDK initializer."""
    return json.dumps(settings.firebase_web_config())
