"""Argon2id password hashing, HttpOnly cookie sessions, RBAC, and login lockout."""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Cookie, Depends, Header, Response
from sqlalchemy.orm import Session

from .db_api import select

from .config import settings
from .database import get_db
from .errors import ApiError
from .firebase import create_session_cookie, verify_session_cookie
from .models import AdminSession, AdminUser

_hasher = PasswordHasher()
# Pre-computed dummy hash to equalize timing when email does not exist
_DUMMY_HASH = _hasher.hash("timing-equalization-placeholder-value")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def dummy_verify(password: str) -> None:
    try:
        _hasher.verify(_DUMMY_HASH, password)
    except Exception:
        pass


def hash_token(raw_token: str) -> str:
    return hmac.new(
        settings.session_secret.encode("utf-8"),
        raw_token.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def create_session(db: Session, user: AdminUser) -> tuple[str, datetime]:
    raw_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours)
    row = AdminSession(
        admin_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=expires_at,
    )
    db.add(row)
    db.commit()
    return raw_token, expires_at


def set_session_cookie(response: Response, raw_token: str, expires_at: datetime) -> None:
    max_age = max(0, int((expires_at - datetime.now(timezone.utc)).total_seconds()))
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path="/",
    )


def _extract_token(
    cookie_token: Optional[str],
    authorization: Optional[str],
) -> Optional[str]:
    if cookie_token:
        return cookie_token.strip()
    if authorization and authorization.lower().startswith("bearer "):
        tok = authorization[7:].strip()
        return tok or None
    return None


def resolve_session_user(
    db: Session,
    cookie_token: Optional[str],
    authorization: Optional[str] = None,
) -> Optional[AdminUser]:
    raw_token = _extract_token(cookie_token, authorization)
    if not raw_token:
        return None
    if settings.auth_backend == "firebase":
        try:
            claims = verify_session_cookie(raw_token)
        except Exception:
            return None
        email = str(claims.get("email", "")).strip().lower()
        if not email:
            return None
        user = db.execute(select(AdminUser).where(AdminUser.email == email)).scalar_one_or_none()
        if not user or not user.is_active or user.role != "admin":
            return None
        return user
    t_hash = hash_token(raw_token)
    row = db.execute(
        select(AdminSession).where(
            AdminSession.token_hash == t_hash,
            AdminSession.revoked_at.is_(None),
        )
    ).scalar_one_or_none()
    if not row:
        return None

    now = datetime.now(timezone.utc)
    exp = row.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp <= now:
        return None

    user = db.get(AdminUser, row.admin_id)
    if not user or not user.is_active:
        return None
    return user


def require_auth(
    session_cookie: Optional[str] = Cookie(default=None, alias=settings.session_cookie_name),
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> AdminUser:
    user = resolve_session_user(db, session_cookie, authorization)
    if not user:
        raise ApiError(401, "UNAUTHORIZED", "Authentication required.")
    return user


def require_role(required_role: str):
    def _dep(user: AdminUser = Depends(require_auth)) -> AdminUser:
        if user.role != required_role:
            raise ApiError(403, "FORBIDDEN", "Insufficient permissions.")
        return user

    return _dep


def create_firebase_session(id_token: str, response: Response) -> datetime:
    """Exchange a verified Firebase ID token for an HttpOnly Firebase session cookie."""
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours)
    ttl_seconds = int((expires_at - datetime.now(timezone.utc)).total_seconds())
    cookie_value = create_session_cookie(id_token, ttl_seconds)
    set_session_cookie(response, cookie_value, expires_at)
    return expires_at


def revoke_session(
    db: Session,
    cookie_token: Optional[str],
    authorization: Optional[str] = None,
) -> None:
    raw_token = _extract_token(cookie_token, authorization)
    if not raw_token or settings.auth_backend == "firebase":
        return
    t_hash = hash_token(raw_token)
    row = db.execute(select(AdminSession).where(AdminSession.token_hash == t_hash)).scalar_one_or_none()
    if row and row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        db.commit()


def check_lockout(user: AdminUser) -> None:
    if user.locked_until is None:
        return
    locked_until = user.locked_until
    if locked_until.tzinfo is None:
        locked_until = locked_until.replace(tzinfo=timezone.utc)
    if locked_until > datetime.now(timezone.utc):
        raise ApiError(429, "ACCOUNT_LOCKED", "Too many failed attempts. Please try again later.")


def record_failed_login(db: Session, user: AdminUser) -> None:
    user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
    if user.failed_login_attempts >= settings.max_failed_logins:
        user.locked_until = datetime.now(timezone.utc) + timedelta(minutes=settings.lockout_minutes)
    db.commit()


def reset_failed_logins(db: Session, user: AdminUser) -> None:
    if user.failed_login_attempts or user.locked_until is not None:
        user.failed_login_attempts = 0
        user.locked_until = None
        db.commit()
