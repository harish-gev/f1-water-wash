"""Idempotent seed script for F1 Water Wash (zero third-party trademarks)."""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy.orm import Session

from .db_api import select

from .config import settings
from .database import Base, SessionLocal, engine, get_db, init_database
from .firebase import ensure_auth_user, firebase_admin_credentials_available
from .models import (
    AdminActivityLog,
    AdminUser,
    BlockedSlot,
    Booking,
    BookingItem,
    BusinessSetting,
    Faq,
    GalleryItem,
    Payment,
    Service,
)
from .security import hash_password
from .storage import ensure_bundled_asset

_ASSET_CACHE: dict[str, str] = {}


def _storage_image(url: str) -> str:
    """Resolve bundled ./assets/images/... paths to Firebase Storage URLs when configured."""
    prefix = "./assets/images/"
    if settings.firebase_storage_bucket and firebase_admin_credentials_available() and url.startswith(prefix):
        filename = url[len(prefix):]
        if filename not in _ASSET_CACHE:
            resolved = ensure_bundled_asset(filename)
            _ASSET_CACHE[filename] = resolved or url
        return _ASSET_CACHE[filename]
    return url


def seed_database(db: Session) -> None:
    # 1. Seed admin account (idempotent)
    admin = db.execute(select(AdminUser).where(AdminUser.email == settings.seed_admin_email)).scalar_one_or_none()
    if not admin:
        admin = AdminUser(
            email=settings.seed_admin_email,
            full_name=settings.seed_admin_name,
            password_hash=hash_password(settings.seed_admin_password) if settings.auth_backend == "sql" else "",
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.flush()

    # Firebase Auth mirror (email/password + admin custom claim) when Firebase Auth is enabled
    if settings.auth_backend == "firebase":
        ensure_auth_user(settings.seed_admin_email, settings.seed_admin_password, settings.seed_admin_name)

    # 2. Business settings
    default_settings = {
        "brand_name": "F1 Water Wash",
        "service_area": "Velachery & nearby areas, Chennai",
        "working_hours": "7:00 AM – 8:00 PM",
        "wash_duration_minutes": "60",
        "phone_placeholder": "To be announced (placeholder)",
        "whatsapp_placeholder": "Business WhatsApp pending setup",
        "doc_version": "1.4",
    }
    for k, v in default_settings.items():
        if not db.get(BusinessSetting, k):
            db.add(BusinessSetting(key=k, value=v))

    # 3. Services (prices start NULL = "Set by admin" per Docs v1.4 pricing rule)
    initial_services = [
        dict(
            id="srv-car-base", name="Normal Car Water Wash", category="car", type="base",
            price=None, duration_min=60, sort_order=1,
            description="High-pressure exterior rinse, wheel & arch flush, microfiber hand wash, and streak-free drying at your doorstep.",
            highlights=["Exterior pressure rinse", "Wheel arch & alloy flush", "Microfiber towel finish"],
            image_url="./assets/images/car-wash.jpg",
        ),
        dict(
            id="srv-bike-base", name="Normal Bike Water Wash", category="bike", type="base",
            price=None, duration_min=60, sort_order=2,
            description="Careful pressure wash covering fairing, tank, engine fins, spokes, and rims with soft-cloth drying.",
            highlights=["Gentle paint-safe pressure", "Engine & wheel degrease rinse", "Streak-free cloth dry"],
            image_url="./assets/images/bike-wash.jpg",
        ),
        dict(
            id="srv-foam-addon", name="Foam Wash", category="both", type="addon",
            price=None, duration_min=15, sort_order=3,
            description="Thick pH-neutral snow foam blanket lifts road grit before contact washing for swirl-free gloss.",
            highlights=["Dense clinging foam", "Lifts abrasive dust safely"],
            image_url="./assets/images/foam-wash.jpg",
        ),
        dict(
            id="srv-dashboard-addon", name="Dashboard Cleaning", category="car", type="addon",
            price=None, duration_min=15, sort_order=4,
            description="Precision wipe-down and matte dressing for dashboard, center console, air vents, and door trims.",
            highlights=["Dust-free console & vents", "Non-greasy matte finish"],
            image_url="./assets/images/interior-detail.jpg",
        ),
        dict(
            id="srv-vacuum-addon", name="Vacuum Cleaning", category="car", type="addon",
            price=None, duration_min=20, sort_order=5,
            description="Battery-powered cabin vacuuming across seats, footwells, mats, and tight seat-rail crevices.",
            highlights=["Deep carpet & mat lift", "Cordless battery suction"],
            image_url="./assets/images/interior-detail.jpg",
        ),
        dict(
            id="srv-chain-addon", name="Chain Lubrication", category="bike", type="addon",
            price=None, duration_min=15, sort_order=6,
            description="Targeted chain wipe-down and protective lube application after drying to reduce wear and noise.",
            highlights=["Post-wash moisture purge", "Smooth silent drive"],
            image_url="./assets/images/bike-wash.jpg",
        ),
    ]
    for s in initial_services:
        if not db.get(Service, s["id"]):
            db.add(Service(**{**s, "image_url": _storage_image(s["image_url"])}))
    db.flush()

    # 4. FAQs
    initial_faqs = [
        ("faq-water", "Do I need to provide water?", "Yes. Customers must provide access to a suitable water connection at the washing location.", True, 1),
        ("faq-electricity", "Do I need to provide electricity?", "No. Our washing equipment operates using cordless battery power — zero plug point needed.", True, 2),
        ("faq-duration", "How long does a wash take?", "Plan approximately one hour per wash booking initially. Optional add-ons may add brief extra time confirmed by our admin.", False, 3),
        ("faq-confirmation", "Is my booking confirmed immediately?", "No. Your request remains in Pending Approval status until the F1 Water Wash admin checks slot availability, contacts you via WhatsApp or phone, and approves it.", False, 4),
        ("faq-guest", "Can I book without creating an account?", "Yes. Guests can book in under two minutes with no login required, then track status using the Booking Reference plus Mobile Number.", False, 5),
        ("faq-cancel", "Can I request cancellation or rescheduling?", "Yes. Submit a cancellation or reschedule request through Track Booking. Your current appointment stays active until the admin approves the change.", False, 6),
        ("faq-payment", "Which payment methods are available?", "UPI and cash are planned initially. Payment is collected at service time and tracked manually by our admin.", False, 7),
        ("faq-pricing", "How are service prices determined?", "All base wash and add-on prices are set and updated directly by the admin. Each booking saves a snapshot of the service names and prices at booking time so later updates never change historical bookings.", False, 8),
    ]
    for fid, q, a, hi, order in initial_faqs:
        if not db.get(Faq, fid):
            db.add(Faq(id=fid, question=q, answer=a, is_highlight=hi, sort_order=order))

    # 5. Gallery items (100% unbranded)
    initial_gallery = [
        ("gal-1", "car", "Obsidian Gloss Paint Reset", "Exterior pressure wash & snow foam rinse", "./assets/images/before-after.jpg", "center", 1),
        ("gal-2", "car", "Crimson Sedan Precision Rinse", "High-pressure doorstep water wash", "./assets/images/car-wash.jpg", "center", 2),
        ("gal-3", "car", "pH-Neutral Snow Foam Stage", "Optional Foam Wash add-on", "./assets/images/foam-wash.jpg", "center", 3),
        ("gal-4", "bike", "Sport Bike Wet-Asphalt Finish", "Bike water wash & chain lubrication", "./assets/images/bike-wash.jpg", "center", 4),
        ("gal-5", "car", "Matte Interior Cockpit Refresh", "Dashboard cleaning & battery vacuum", "./assets/images/interior-detail.jpg", "center", 5),
        ("gal-6", "bike", "Precision Chain & Rim Care", "Optional Chain Lubrication add-on", "./assets/images/bike-wash.jpg", "68% 72%", 6),
    ]
    for gid, cat, title, sub, img, focal, order in initial_gallery:
        if not db.get(GalleryItem, gid):
            db.add(GalleryItem(id=gid, category=cat, title=title, subtitle=sub, image_url=_storage_image(img), focal_pos=focal, sort_order=order))

    # 6. Sample bookings & blocked slot (matches frontend Track Booking demo)
    tomorrow = date.today() + timedelta(days=1)
    if not db.execute(select(Booking).where(Booking.ref == "F1W-2026-101")).scalar_one_or_none():
        b1 = Booking(
            ref="F1W-2026-101",
            customer_name="Arjun Karthik",
            mobile="9876543210",
            vehicle_type="car",
            vehicle_model="Compact SUV (Example)",
            registration_no="TN09AB1234",
            total_snapshot=None,
            booking_date=tomorrow,
            time_slot="09:00 AM",
            address="14, 2nd Main Road, Vijayanagar, Velachery, Chennai",
            landmark="Near main park gate",
            latitude=12.9789,
            longitude=80.2206,
            instructions="Ground floor covered parking; tap available beside pillar.",
            payment_method="UPI",
            payment_status="Unpaid",
            status="Pending",
            communication_status="Not Contacted",
            admin_note="Sample demo booking for Track Booking & Admin verification.",
        )
        db.add(b1)
        db.flush()
        db.add(BookingItem(booking_id=b1.id, service_id="srv-car-base", service_name_snapshot="Normal Car Water Wash", price_snapshot=None))
        db.add(BookingItem(booking_id=b1.id, service_id="srv-foam-addon", service_name_snapshot="Foam Wash", price_snapshot=None))
        db.add(Payment(booking_id=b1.id, method="UPI", amount=None, status="Unpaid"))

    if not db.execute(select(Booking).where(Booking.ref == "F1W-2026-102")).scalar_one_or_none():
        b2 = Booking(
            ref="F1W-2026-102",
            customer_name="Divya Menon",
            mobile="9840123456",
            vehicle_type="bike",
            vehicle_model="Street Sport 250 (Example)",
            registration_no="",
            total_snapshot=None,
            booking_date=tomorrow,
            time_slot="11:00 AM",
            address="28, Baby Nagar 3rd Street, Velachery, Chennai",
            landmark="Opposite community hall",
            latitude=12.9841,
            longitude=80.2148,
            instructions="Side courtyard tap connection ready.",
            payment_method="Cash",
            payment_status="Unpaid",
            status="Confirmed",
            communication_status="Confirmed",
            admin_note="Water access verified over call.",
        )
        db.add(b2)
        db.flush()
        db.add(BookingItem(booking_id=b2.id, service_id="srv-bike-base", service_name_snapshot="Normal Bike Water Wash", price_snapshot=None))
        db.add(BookingItem(booking_id=b2.id, service_id="srv-chain-addon", service_name_snapshot="Chain Lubrication", price_snapshot=None))
        db.add(Payment(booking_id=b2.id, method="Cash", amount=None, status="Unpaid"))

    if not db.execute(
        select(BlockedSlot).where(BlockedSlot.blocked_date == tomorrow, BlockedSlot.time_slot == "01:00 PM")
    ).scalar_one_or_none():
        db.add(BlockedSlot(blocked_date=tomorrow, time_slot="01:00 PM", reason="Equipment recharge & transit buffer", created_by=admin.id))

    if db.execute(select(AdminActivityLog)).first() is None:
        db.add(AdminActivityLog(admin_id=admin.id, action="Database seeded with v1.4 defaults (unbranded sample data).", entity_type="system", entity_id="seed"))

    db.commit()


def main() -> None:
    init_database()
    if settings.data_backend == "firestore":
        from .firestore_orm import FirestoreSession

        with FirestoreSession() as db:  # type: ignore[attr-defined]
            seed_database(db)
    else:
        with SessionLocal() as db:
            seed_database(db)
    print(f"Seed complete ({settings.data_backend}). Admin login email: {settings.seed_admin_email}")


if __name__ == "__main__":
    main()
