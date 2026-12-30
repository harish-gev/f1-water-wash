"""Firebase Storage image helpers."""
from __future__ import annotations

import re
import uuid
from typing import Optional

from .config import ROOT_DIR, settings
from .firebase import get_storage_bucket

_ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}
_MAX_BYTES = 5 * 1024 * 1024  # 5 MB


def public_url(blob_path: str) -> str:
    """Return a public HTTPS URL for a Firebase Storage object."""
    return f"{settings.storage_base_url}/{blob_path.lstrip('/')}"


def upload_image_bytes(data: bytes, content_type: str, folder: str = "uploads", name: Optional[str] = None) -> str:
    """Upload raw image bytes to Firebase Storage and return its public URL.

    Raises ValueError for unsupported types / oversized payloads and RuntimeError
    when Firebase Storage is not configured.
    """
    ext = _ALLOWED_TYPES.get(content_type.lower().split(";")[0].strip())
    if not ext:
        raise ValueError("Only JPEG, PNG, WebP, and GIF images are allowed.")
    if not data or len(data) > _MAX_BYTES:
        raise ValueError("Image must be between 1 byte and 5 MB.")
    if not settings.firebase_storage_bucket:
        raise RuntimeError("FIREBASE_STORAGE_BUCKET is not configured.")

    safe_name = name or f"{uuid.uuid4().hex}{ext}"
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "-", safe_name)
    blob_path = f"{folder.strip('/')}/{safe_name}" if folder else safe_name
    blob = get_storage_bucket().blob(blob_path)
    blob.upload_from_string(data, content_type=content_type)
    return public_url(blob_path)


def ensure_bundled_asset(filename: str) -> Optional[str]:
    """Upload a bundled assets/images file once and return its Firebase Storage URL.

    Returns None when Firebase Storage is not configured or the local file is absent.
    """
    if not settings.firebase_storage_bucket:
        return None
    path = ROOT_DIR / "assets" / "images" / filename
    suffix = path.suffix.lower()
    content_type = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}.get(suffix)
    if not path.is_file() or not content_type:
        return None
    blob_path = f"images/{filename}"
    try:
        blob = get_storage_bucket().blob(blob_path)
        if not blob.exists():
            blob.upload_from_filename(str(path), content_type=content_type)
    except Exception:
        # Seeding must remain resilient when Admin SDK credentials/permissions are absent.
        return None
    return public_url(blob_path)
