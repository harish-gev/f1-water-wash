"""Protected Admin API routes — strict RBAC (require_auth + require_role('admin'))."""
from __future__ import annotations

import re
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

import httpx
from fastapi import APIRouter, Cookie, Depends, File, Header, Query, Response, UploadFile
from sqlalchemy.orm import Session

from ..db_api import desc, select, selectinload

from ..config import settings
from ..database import get_db
from ..errors import ApiError
from ..models import (
    AdminActivityLog,
    AdminUser,
    BlockedSlot,
    Booking,
    Faq,
    GalleryItem,
    Service,
)
from ..rate_limit import limit_dependency
from ..schemas import (
    AdminBookingUpdateIn,
    AdminLoginIn,
    ResolveRequestIn,
    ServiceCreateIn,
    ServiceUpdateIn,
    ToggleBlockedSlotIn,
)
from ..firebase import verify_id_token
from ..security import (
    check_lockout,
    clear_session_cookie,
    create_firebase_session,
    create_session,
    dummy_verify,
    record_failed_login,
    require_role,
    reset_failed_logins,
    revoke_session,
    set_session_cookie,
    verify_password,
)
from ..storage import upload_image_bytes
from .public import compute_slot_status, serialize_booking, serialize_service

router = APIRouter(prefix="/api/v1/admin", tags=["Internal"])
_require_admin = require_role("admin")


def _firebase_password_to_id_token(email: str, password: str) -> str:
    """Sign in with Firebase Auth's REST endpoint (Admin SDK cannot verify passwords)."""
    if not settings.firebase_api_key:
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")
    try:
        res = httpx.post(
            f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={settings.firebase_api_key}",
            json={"email": email, "password": password, "returnSecureToken": True},
            timeout=10,
        )
    except httpx.HTTPError:
        raise ApiError(503, "AUTH_UNAVAILABLE", "Authentication service unavailable.")
    if res.status_code != 200:
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")
    return str(res.json().get("idToken", ""))


def _firebase_login(payload: AdminLoginIn, response: Response, db: Session) -> dict:
    email = (payload.email or "").strip().lower()
    user = (
        db.execute(select(AdminUser).where(AdminUser.email == email)).scalar_one_or_none()
        if email
        else None
    )
    if user:
        check_lockout(user)
    try:
        id_token = payload.idToken or ""
        if not id_token:
            if not email or not payload.password:
                raise ApiError(400, "INVALID_LOGIN_PAYLOAD", "Email and password or an ID token are required.")
            id_token = _firebase_password_to_id_token(email, payload.password)
        claims = verify_id_token(id_token)
        token_email = str(claims.get("email", "")).strip().lower()
        user = user or db.execute(select(AdminUser).where(AdminUser.email == token_email)).scalar_one_or_none()
        if not user or not user.is_active:
            raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")
        if user.role != "admin":
            raise ApiError(403, "FORBIDDEN", "Insufficient permissions.")
    except ApiError as exc:
        if exc.status_code == 401 and user:
            record_failed_login(db, user)
        raise
    except Exception:
        if user:
            record_failed_login(db, user)
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")

    reset_failed_logins(db, user)
    expires_at = create_firebase_session(id_token, response)
    db.add(AdminActivityLog(admin_id=user.id, action="Administrator signed in (Firebase Auth).", entity_type="auth", entity_id=user.id))
    db.commit()
    return {
        "expiresAt": expires_at.isoformat(),
        "redirectTo": f"{settings.admin_path}/dashboard",
        "admin": {"id": user.id, "email": user.email, "fullName": user.full_name, "role": user.role},
    }


@router.post(
    "/login",
    dependencies=[Depends(limit_dependency("login", settings.rate_limit_login_rpm))],
)
def admin_login(payload: AdminLoginIn, response: Response, db: Session = Depends(get_db)):
    if settings.auth_backend == "firebase":
        return _firebase_login(payload, response, db)

    email = (payload.email or "").strip().lower()
    password = payload.password or ""
    user = db.execute(select(AdminUser).where(AdminUser.email == email)).scalar_one_or_none()

    if not user:
        dummy_verify(password)
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")

    check_lockout(user)

    if not user.is_active or not verify_password(password, user.password_hash):
        record_failed_login(db, user)
        raise ApiError(401, "INVALID_CREDENTIALS", "Invalid credentials.")

    if user.role != "admin":
        raise ApiError(403, "FORBIDDEN", "Insufficient permissions.")

    reset_failed_logins(db, user)
    token, expires_at = create_session(db, user)
    set_session_cookie(response, token, expires_at)

    db.add(AdminActivityLog(admin_id=user.id, action="Administrator signed in.", entity_type="auth", entity_id=user.id))
    db.commit()

    return {
        "expiresAt": expires_at.isoformat(),
        "redirectTo": f"{settings.admin_path}/dashboard",
        "admin": {"id": user.id, "email": user.email, "fullName": user.full_name, "role": user.role},
    }


@router.post("/logout", status_code=204)
def admin_logout(
    response: Response,
    session_cookie: Optional[str] = Cookie(default=None, alias=settings.session_cookie_name),
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    revoke_session(db, session_cookie, authorization)
    clear_session_cookie(response)
    response.status_code = 204
    return response


@router.get("/me")
def admin_me(admin: AdminUser = Depends(_require_admin)):
    return {"id": admin.id, "email": admin.email, "fullName": admin.full_name, "role": admin.role}


@router.get("/overview")
def admin_overview(admin: AdminUser = Depends(_require_admin), db: Session = Depends(get_db)):
    bookings = db.execute(select(Booking)).scalars().all()
    pending = sum(1 for b in bookings if b.status in ("Pending", "Cancellation Requested"))
    confirmed = sum(1 for b in bookings if b.status == "Confirmed")
    completed = sum(1 for b in bookings if b.status == "Completed")
    paid_revenue = sum(
        (b.total_snapshot for b in bookings if b.payment_status == "Paid" and b.total_snapshot is not None),
        Decimal("0.00"),
    )
    return {
        "totalBookings": len(bookings),
        "pendingRequests": pending,
        "confirmed": confirmed,
        "completed": completed,
        "paidRevenue": float(paid_revenue),
        "admin": admin.email,
    }


@router.get("/bookings")
def admin_list_bookings(_admin: AdminUser = Depends(_require_admin), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
        .order_by(desc(Booking.created_at))
    ).scalars().all()
    return {"bookings": [serialize_booking(b) for b in rows]}


@router.patch("/bookings/{ref}")
def admin_update_booking(
    ref: str,
    payload: AdminBookingUpdateIn,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    booking = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
        .where(Booking.ref == ref.strip().upper())
    ).scalar_one_or_none()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")

    if payload.status == "Confirmed" and booking.status != "Confirmed":
        slot_info = compute_slot_status(db, booking.booking_date, booking.time_slot)
        if slot_info["status"] == "booked":
            raise ApiError(409, "SLOT_CAPACITY_CONFLICT", f"{booking.booking_date} {booking.time_slot} already has a confirmed booking.")
        if slot_info["status"] == "blocked":
            raise ApiError(409, "SLOT_BLOCKED", f"{booking.booking_date} {booking.time_slot} is blocked.")

    if payload.status is not None:
        booking.status = payload.status
    if payload.communicationStatus is not None:
        booking.communication_status = payload.communicationStatus
    if payload.adminNote is not None:
        booking.admin_note = payload.adminNote.strip()
    if payload.paymentStatus is not None:
        booking.payment_status = payload.paymentStatus
        if booking.payment:
            booking.payment.status = payload.paymentStatus
            booking.payment.recorded_at = datetime.now(timezone.utc) if payload.paymentStatus == "Paid" else None
    if payload.paymentNote is not None and booking.payment:
        booking.payment.reference_note = payload.paymentNote.strip()

    db.add(
        AdminActivityLog(
            admin_id=admin.id,
            action=f"Updated {booking.ref} -> status: {booking.status}, comm: {booking.communication_status}, pay: {booking.payment_status}.",
            entity_type="booking",
            entity_id=booking.ref,
        )
    )
    db.commit()
    db.refresh(booking)
    return serialize_booking(booking)


@router.post("/bookings/{ref}/requests/{request_id}/resolve")
def admin_resolve_request(
    ref: str,
    request_id: str,
    payload: ResolveRequestIn,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    booking = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
        .where(Booking.ref == ref.strip().upper())
    ).scalar_one_or_none()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.")

    req = next((r for r in booking.requests if r.id == request_id and r.status == "pending"), None)
    if not req:
        raise ApiError(404, "REQUEST_NOT_FOUND", "Pending request not found.")

    if req.request_type == "cancel":
        booking.status = "Cancelled" if payload.approve else "Confirmed"
    elif req.request_type == "reschedule" and payload.approve:
        assert req.requested_date is not None and req.requested_time_slot is not None
        slot_info = compute_slot_status(db, req.requested_date, req.requested_time_slot)
        if slot_info["status"] != "available":
            raise ApiError(409, "SLOT_UNAVAILABLE", f"Requested slot {req.requested_date} {req.requested_time_slot} is {slot_info['status']}.")
        booking.booking_date = req.requested_date
        booking.time_slot = req.requested_time_slot
        booking.admin_note = payload.note.strip() or f"Rescheduled to {req.requested_date} {req.requested_time_slot}."

    req.status = "approved" if payload.approve else "rejected"
    req.admin_note = payload.note.strip()
    req.resolved_by = admin.id
    req.resolved_at = datetime.now(timezone.utc)

    db.add(
        AdminActivityLog(
            admin_id=admin.id,
            action=f"{req.status.capitalize()} {req.request_type} request for {booking.ref}.",
            entity_type="cancellation_request",
            entity_id=booking.ref,
        )
    )
    db.commit()
    db.refresh(booking)
    return serialize_booking(booking)


@router.get("/services")
def admin_list_services(_admin: AdminUser = Depends(_require_admin), db: Session = Depends(get_db)):
    rows = db.execute(select(Service).order_by(Service.sort_order, Service.name)).scalars().all()
    return {"services": [serialize_service(s) for s in rows]}


@router.post("/services", status_code=201)
def admin_create_service(
    payload: ServiceCreateIn,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    slug = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")[:48]
    sid = f"srv-{slug}"
    if db.get(Service, sid):
        sid = f"srv-{slug}-{int(datetime.now(timezone.utc).timestamp()) % 10000}"

    srv = Service(
        id=sid,
        name=payload.name.strip(),
        category=payload.category,
        type=payload.type,
        price=payload.price,
        duration_min=payload.durationMin,
        description=payload.description.strip(),
        highlights=payload.highlights,
        image_url=payload.image,
        is_active=True,
        sort_order=50,
    )
    db.add(srv)
    db.add(AdminActivityLog(admin_id=admin.id, action=f"Created service '{srv.name}'.", entity_type="service", entity_id=sid))
    db.commit()
    db.refresh(srv)
    return serialize_service(srv)


@router.patch("/services/{service_id}")
def admin_update_service(
    service_id: str,
    payload: ServiceUpdateIn,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    srv = db.get(Service, service_id)
    if not srv:
        raise ApiError(404, "SERVICE_NOT_FOUND", "Service not found.")

    if payload.name is not None:
        srv.name = payload.name.strip()
    if payload.category is not None:
        srv.category = payload.category
    if payload.type is not None:
        srv.type = payload.type
    if payload.clearPrice:
        srv.price = None
    elif payload.price is not None:
        srv.price = payload.price
    if payload.durationMin is not None:
        srv.duration_min = payload.durationMin
    if payload.description is not None:
        srv.description = payload.description.strip()
    if payload.highlights is not None:
        srv.highlights = payload.highlights
    if payload.active is not None:
        srv.is_active = payload.active

    price_label = f"₹{srv.price}" if srv.price is not None else "Set by admin"
    db.add(
        AdminActivityLog(
            admin_id=admin.id,
            action=f"Updated service '{srv.name}' (price: {price_label}, active: {srv.is_active}).",
            entity_type="service",
            entity_id=srv.id,
        )
    )
    db.commit()
    db.refresh(srv)
    return serialize_service(srv)


@router.delete("/services/{service_id}")
def admin_archive_service(
    service_id: str,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    srv = db.get(Service, service_id)
    if not srv:
        raise ApiError(404, "SERVICE_NOT_FOUND", "Service not found.")
    srv.is_active = False
    db.add(AdminActivityLog(admin_id=admin.id, action=f"Archived service '{srv.name}'.", entity_type="service", entity_id=srv.id))
    db.commit()
    return serialize_service(srv)


@router.post("/images", status_code=201)
async def admin_upload_image(
    file: UploadFile = File(...),
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Upload an image to Firebase Storage and return its public URL."""
    data = await file.read()
    try:
        url = upload_image_bytes(data, file.content_type or "", folder="uploads")
    except ValueError as exc:
        raise ApiError(400, "INVALID_IMAGE", str(exc))
    except RuntimeError as exc:
        raise ApiError(503, "STORAGE_UNAVAILABLE", str(exc))
    db.add(
        AdminActivityLog(
            admin_id=admin.id,
            action=f"Uploaded image to Firebase Storage: {file.filename or 'image'}.",
            entity_type="image",
            entity_id=url,
        )
    )
    db.commit()
    return {"url": url}


@router.get("/blocked-slots")
def admin_list_blocked_slots(
    target_date: Optional[date] = Query(default=None, alias="date"),
    _admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    stmt = select(BlockedSlot).order_by(BlockedSlot.blocked_date, BlockedSlot.time_slot)
    if target_date:
        stmt = stmt.where(BlockedSlot.blocked_date == target_date)
    rows = db.execute(stmt).scalars().all()
    return {
        "blockedSlots": [
            {"date": r.blocked_date.isoformat(), "timeSlot": r.time_slot, "reason": r.reason}
            for r in rows
        ]
    }


@router.post("/blocked-slots/toggle")
def admin_toggle_blocked_slot(
    payload: ToggleBlockedSlotIn,
    admin: AdminUser = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    existing = db.execute(
        select(BlockedSlot).where(
            BlockedSlot.blocked_date == payload.date,
            BlockedSlot.time_slot == payload.timeSlot,
        )
    ).scalar_one_or_none()
    if existing:
        db.delete(existing)
        blocked = False
        action = f"Unblocked slot {payload.date} {payload.timeSlot}."
    else:
        db.add(BlockedSlot(blocked_date=payload.date, time_slot=payload.timeSlot, reason=payload.reason.strip(), created_by=admin.id))
        blocked = True
        action = f"Blocked slot {payload.date} {payload.timeSlot} ({payload.reason.strip()})."

    db.add(AdminActivityLog(admin_id=admin.id, action=action, entity_type="slot", entity_id=f"{payload.date}:{payload.timeSlot}"))
    db.commit()
    return {"date": payload.date.isoformat(), "timeSlot": payload.timeSlot, "blocked": blocked}


@router.get("/activity-log")
def admin_activity_log(_admin: AdminUser = Depends(_require_admin), db: Session = Depends(get_db)):
    rows = db.execute(select(AdminActivityLog).order_by(desc(AdminActivityLog.created_at)).limit(100)).scalars().all()
    return {
        "activityLog": [
            {"ts": r.created_at.isoformat(), "action": r.action, "entityType": r.entity_type, "entityId": r.entity_id}
            for r in rows
        ]
    }


@router.get("/export")
def admin_export_backup(_admin: AdminUser = Depends(_require_admin), db: Session = Depends(get_db)):
    services = db.execute(select(Service).order_by(Service.sort_order)).scalars().all()
    bookings = db.execute(
        select(Booking).options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
    ).scalars().all()
    blocked = db.execute(select(BlockedSlot)).scalars().all()
    faqs = db.execute(select(Faq).order_by(Faq.sort_order)).scalars().all()
    gallery = db.execute(select(GalleryItem).order_by(GalleryItem.sort_order)).scalars().all()
    logs = db.execute(select(AdminActivityLog).order_by(desc(AdminActivityLog.created_at)).limit(100)).scalars().all()
    return {
        "exportedAt": datetime.now(timezone.utc).isoformat(),
        "services": [serialize_service(s) for s in services],
        "bookings": [serialize_booking(b) for b in bookings],
        "blockedSlots": [{"date": r.blocked_date.isoformat(), "timeSlot": r.time_slot, "reason": r.reason} for r in blocked],
        "faqs": [{"id": f.id, "question": f.question, "answer": f.answer, "highlight": f.is_highlight} for f in faqs],
        "gallery": [{"id": g.id, "category": g.category, "title": g.title, "subtitle": g.subtitle, "image": g.image_url} for g in gallery],
        "activityLog": [{"ts": r.created_at.isoformat(), "action": r.action} for r in logs],
    }
