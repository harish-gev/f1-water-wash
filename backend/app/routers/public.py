"""Public API routes: health, config, catalog, slots, guest bookings, lookup, and requests."""
from __future__ import annotations

import secrets
from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..db_api import select, selectinload

from ..config import settings
from ..database import get_db
from ..errors import ApiError
from ..models import (
    AdminActivityLog,
    BlockedSlot,
    Booking,
    BookingItem,
    BusinessSetting,
    CancellationRequest,
    Faq,
    GalleryItem,
    Payment,
    Service,
)
from ..rate_limit import limit_dependency
from ..schemas import (
    TIME_SLOTS,
    BookingCreateIn,
    BookingLookupIn,
    BookingOut,
    CancellationRequestIn,
    RescheduleRequestIn,
)

router = APIRouter(prefix="/api/v1", tags=["Public"])


def serialize_service(s: Service) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "category": s.category,
        "type": s.type,
        "price": float(s.price) if s.price is not None else None,
        "durationMin": s.duration_min,
        "active": s.is_active,
        "description": s.description,
        "highlights": s.highlights or [],
        "image": s.image_url,
    }


def serialize_booking(b: Booking) -> dict:
    pending_req = next((r for r in b.requests if r.status == "pending"), None)
    return {
        "ref": b.ref,
        "createdAt": b.created_at.isoformat(),
        "customerName": b.customer_name,
        "mobile": b.mobile,
        "vehicleType": b.vehicle_type,
        "vehicleModel": b.vehicle_model,
        "registration": b.registration_no,
        "servicesSnapshot": [
            {
                "id": it.service_id,
                "name": it.service_name_snapshot,
                "price": float(it.price_snapshot) if it.price_snapshot is not None else None,
            }
            for it in b.items
        ],
        "totalSnapshot": float(b.total_snapshot) if b.total_snapshot is not None else None,
        "date": b.booking_date.isoformat(),
        "timeSlot": b.time_slot,
        "address": b.address,
        "landmark": b.landmark,
        "coords": {"lat": b.latitude, "lng": b.longitude} if b.latitude is not None and b.longitude is not None else None,
        "paymentMethod": b.payment_method,
        "paymentStatus": b.payment_status,
        "paymentNote": b.payment.reference_note if b.payment else "",
        "status": b.status,
        "communicationStatus": b.communication_status,
        "instructions": b.instructions,
        "adminNote": b.admin_note,
        "pendingRequest": (
            {
                "id": pending_req.id,
                "type": pending_req.request_type,
                "reason": pending_req.reason,
                "newDate": pending_req.requested_date.isoformat() if pending_req.requested_date else None,
                "newTimeSlot": pending_req.requested_time_slot,
                "requestedAt": pending_req.created_at.isoformat(),
            }
            if pending_req
            else None
        ),
    }


def compute_slot_status(db: Session, target_date: date, time_slot: str) -> dict:
    blocked = db.execute(
        select(BlockedSlot).where(
            BlockedSlot.blocked_date == target_date,
            BlockedSlot.time_slot == time_slot,
        )
    ).scalar_one_or_none()
    if blocked:
        return {"timeSlot": time_slot, "status": "blocked", "reason": blocked.reason, "pendingCount": 0}

    confirmed = db.execute(
        select(Booking).where(
            Booking.booking_date == target_date,
            Booking.time_slot == time_slot,
            Booking.status.in_(("Confirmed", "In Progress")),
        )
    ).scalar_one_or_none()
    if confirmed:
        return {"timeSlot": time_slot, "status": "booked", "reason": "Confirmed booking", "pendingCount": 0}

    pending_rows = db.execute(
        select(Booking).where(
            Booking.booking_date == target_date,
            Booking.time_slot == time_slot,
            Booking.status.in_(("Pending", "Cancellation Requested")),
        )
    ).scalars().all()
    return {"timeSlot": time_slot, "status": "available", "reason": "", "pendingCount": len(pending_rows)}


@router.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(select(BusinessSetting).limit(1))
    return {"status": "ok", "database": "connected", "environment": settings.environment}


@router.get("/config", dependencies=[Depends(limit_dependency("pub", settings.rate_limit_public_rpm))])
def get_public_config(db: Session = Depends(get_db)):
    rows = db.execute(select(BusinessSetting)).scalars().all()
    return {
        "settings": {r.key: r.value for r in rows},
        "timeSlots": TIME_SLOTS,
        "storageBaseUrl": settings.storage_base_url,
    }


@router.get("/services", dependencies=[Depends(limit_dependency("pub", settings.rate_limit_public_rpm))])
def list_services(
    vehicle_type: Optional[str] = Query(default=None, pattern="^(car|bike)$"),
    db: Session = Depends(get_db),
):
    stmt = select(Service).where(Service.is_active.is_(True)).order_by(Service.sort_order, Service.name)
    if vehicle_type:
        stmt = stmt.where(Service.category.in_((vehicle_type, "both")))
    services = db.execute(stmt).scalars().all()
    return {"services": [serialize_service(s) for s in services]}


@router.get("/gallery", dependencies=[Depends(limit_dependency("pub", settings.rate_limit_public_rpm))])
def list_gallery(
    category: Optional[str] = Query(default=None, pattern="^(car|bike)$"),
    db: Session = Depends(get_db),
):
    stmt = select(GalleryItem).where(GalleryItem.is_active.is_(True)).order_by(GalleryItem.sort_order)
    if category:
        stmt = stmt.where(GalleryItem.category == category)
    items = db.execute(stmt).scalars().all()
    return {
        "items": [
            {
                "id": g.id,
                "category": g.category,
                "title": g.title,
                "subtitle": g.subtitle,
                "image": g.image_url,
                "focalPos": g.focal_pos,
            }
            for g in items
        ]
    }


@router.get("/faqs", dependencies=[Depends(limit_dependency("pub", settings.rate_limit_public_rpm))])
def list_faqs(db: Session = Depends(get_db)):
    rows = db.execute(select(Faq).where(Faq.is_active.is_(True)).order_by(Faq.sort_order)).scalars().all()
    return {
        "faqs": [
            {"id": f.id, "question": f.question, "answer": f.answer, "highlight": f.is_highlight}
            for f in rows
        ]
    }


@router.get("/slots", dependencies=[Depends(limit_dependency("pub", settings.rate_limit_public_rpm))])
def list_slots(target_date: date = Query(..., alias="date"), db: Session = Depends(get_db)):
    return {
        "date": target_date.isoformat(),
        "slots": [compute_slot_status(db, target_date, slot) for slot in TIME_SLOTS],
    }


def _generate_unique_ref(db: Session, year: int) -> str:
    for _ in range(10):
        suffix = 100 + secrets.randbelow(900)
        ref = f"F1W-{year}-{suffix}"
        if not db.execute(select(Booking.id).where(Booking.ref == ref)).scalar_one_or_none():
            return ref
    return f"F1W-{year}-{secrets.token_hex(3).upper()}"


@router.post(
    "/bookings",
    status_code=201,
    response_model=BookingOut,
    dependencies=[Depends(limit_dependency("write", settings.rate_limit_write_rpm))],
)
def create_booking(payload: BookingCreateIn, db: Session = Depends(get_db)):
    if payload.date < date.today():
        raise ApiError(400, "PAST_DATE", "Booking date cannot be in the past.")

    slot_info = compute_slot_status(db, payload.date, payload.timeSlot)
    if slot_info["status"] != "available":
        raise ApiError(409, "SLOT_UNAVAILABLE", f"Selected slot is {slot_info['status']}. Please pick another time.")

    # Deduplicate service IDs while preserving order and validate active status
    unique_ids = list(dict.fromkeys(payload.serviceIds))
    services = db.execute(
        select(Service).where(Service.id.in_(unique_ids), Service.is_active.is_(True))
    ).scalars().all()
    service_map = {s.id: s for s in services}

    if len(service_map) != len(unique_ids):
        raise ApiError(400, "INVALID_SERVICE", "One or more selected services are invalid or archived.")

    ordered_services = [service_map[sid] for sid in unique_ids]
    for s in ordered_services:
        if s.category not in (payload.vehicleType, "both"):
            raise ApiError(
                400,
                "SERVICE_VEHICLE_MISMATCH",
                f"Service '{s.name}' is not available for {payload.vehicleType} bookings.",
            )

    # Server-side authoritative total snapshot (never trust browser total)
    if any(s.price is None for s in ordered_services):
        total_snapshot: Optional[Decimal] = None
    else:
        total_snapshot = sum((s.price for s in ordered_services if s.price is not None), Decimal("0.00"))

    ref = _generate_unique_ref(db, payload.date.year)
    booking = Booking(
        ref=ref,
        customer_name=payload.customerName.strip(),
        mobile=payload.mobile,
        vehicle_type=payload.vehicleType,
        vehicle_model=payload.vehicleModel.strip(),
        registration_no=payload.registration.strip().upper(),
        total_snapshot=total_snapshot,
        booking_date=payload.date,
        time_slot=payload.timeSlot,
        address=payload.address.strip(),
        landmark=payload.landmark.strip(),
        latitude=payload.coords.lat if payload.coords else None,
        longitude=payload.coords.lng if payload.coords else None,
        instructions=payload.instructions.strip(),
        payment_method=payload.paymentMethod,
        payment_status="Unpaid",
        status="Pending",
        communication_status="Not Contacted",
    )
    db.add(booking)
    db.flush()

    for s in ordered_services:
        db.add(
            BookingItem(
                booking_id=booking.id,
                service_id=s.id,
                service_name_snapshot=s.name,
                price_snapshot=s.price,
            )
        )
    db.add(Payment(booking_id=booking.id, method=payload.paymentMethod, amount=total_snapshot, status="Unpaid"))
    db.add(
        AdminActivityLog(
            action=f"New guest booking request {ref} ({booking.vehicle_type}, {booking.booking_date} {booking.time_slot}).",
            entity_type="booking",
            entity_id=ref,
        )
    )
    db.commit()

    saved = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
        .where(Booking.id == booking.id)
    ).scalar_one()
    return serialize_booking(saved)


def _find_verified_booking(db: Session, ref: str, mobile: str) -> Booking:
    booking = db.execute(
        select(Booking)
        .options(selectinload(Booking.items), selectinload(Booking.requests), selectinload(Booking.payment))
        .where(Booking.ref == ref.strip().upper(), Booking.mobile == mobile)
    ).scalar_one_or_none()
    if not booking:
        raise ApiError(404, "BOOKING_NOT_FOUND", "No matching booking found for that reference and mobile number.")
    return booking


@router.post(
    "/bookings/lookup",
    response_model=BookingOut,
    dependencies=[Depends(limit_dependency("write", settings.rate_limit_write_rpm))],
)
def lookup_booking(payload: BookingLookupIn, db: Session = Depends(get_db)):
    booking = _find_verified_booking(db, payload.ref, payload.mobile)
    return serialize_booking(booking)


@router.post(
    "/bookings/{ref}/cancellation-requests",
    status_code=201,
    response_model=BookingOut,
    dependencies=[Depends(limit_dependency("write", settings.rate_limit_write_rpm))],
)
def request_cancellation(ref: str, payload: CancellationRequestIn, db: Session = Depends(get_db)):
    booking = _find_verified_booking(db, ref, payload.mobile)
    if booking.status in ("Completed", "Cancelled", "Rejected"):
        raise ApiError(409, "CANNOT_CANCEL", f"Cannot request cancellation for a {booking.status} booking.")
    if any(r.status == "pending" for r in booking.requests):
        raise ApiError(409, "REQUEST_ALREADY_PENDING", "A pending request already exists for this booking.")

    db.add(
        CancellationRequest(
            booking_id=booking.id,
            request_type="cancel",
            reason=payload.reason.strip() or "Customer requested cancellation",
            status="pending",
        )
    )
    booking.status = "Cancellation Requested"
    db.add(AdminActivityLog(action=f"Cancellation requested for {booking.ref}.", entity_type="booking", entity_id=booking.ref))
    db.commit()
    db.refresh(booking)
    return serialize_booking(_find_verified_booking(db, booking.ref, booking.mobile))


@router.post(
    "/bookings/{ref}/reschedule-requests",
    status_code=201,
    response_model=BookingOut,
    dependencies=[Depends(limit_dependency("write", settings.rate_limit_write_rpm))],
)
def request_reschedule(ref: str, payload: RescheduleRequestIn, db: Session = Depends(get_db)):
    booking = _find_verified_booking(db, ref, payload.mobile)
    if booking.status in ("Completed", "Cancelled", "Rejected"):
        raise ApiError(409, "CANNOT_RESCHEDULE", f"Cannot reschedule a {booking.status} booking.")
    if payload.newDate < date.today():
        raise ApiError(400, "PAST_DATE", "Requested date cannot be in the past.")
    if any(r.status == "pending" for r in booking.requests):
        raise ApiError(409, "REQUEST_ALREADY_PENDING", "A pending request already exists for this booking.")

    db.add(
        CancellationRequest(
            booking_id=booking.id,
            request_type="reschedule",
            reason=payload.reason.strip() or "Customer requested new slot",
            requested_date=payload.newDate,
            requested_time_slot=payload.newTimeSlot,
            status="pending",
        )
    )
    db.add(
        AdminActivityLog(
            action=f"Reschedule requested for {booking.ref} -> {payload.newDate} {payload.newTimeSlot}.",
            entity_type="booking",
            entity_id=booking.ref,
        )
    )
    db.commit()
    return serialize_booking(_find_verified_booking(db, booking.ref, booking.mobile))
