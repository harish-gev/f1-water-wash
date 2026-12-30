"""Pydantic v2 request/response schemas with strict validation."""
from __future__ import annotations

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

TIME_SLOTS = [
    "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM",
    "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM",
    "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM",
    "07:00 PM",
]

BookingStatus = Literal[
    "Pending", "Confirmed", "Cancellation Requested",
    "Cancelled", "Rejected", "In Progress", "Completed",
]
CommStatus = Literal["Not Contacted", "Contacted", "Awaiting Response", "Confirmed"]
PaymentMethod = Literal["UPI", "Cash"]
PaymentStatus = Literal["Unpaid", "Paid"]


def _clean_mobile(v: str) -> str:
    digits = re.sub(r"\D", "", str(v or ""))
    if len(digits) < 10 or len(digits) > 15:
        raise ValueError("Mobile number must contain 10 to 15 digits.")
    return digits[-10:] if len(digits) == 10 else digits


# --- Services ---
class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    category: Literal["car", "bike", "both"]
    type: Literal["base", "addon"]
    price: Optional[float] = None
    durationMin: int
    active: bool
    description: str
    highlights: list[str]
    image: str


class ServiceCreateIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    category: Literal["car", "bike", "both"]
    type: Literal["base", "addon"]
    price: Optional[Decimal] = Field(default=None, ge=0)
    durationMin: int = Field(default=60, ge=5, le=240)
    description: str = Field(default="", max_length=1000)
    highlights: list[str] = Field(default_factory=list)
    image: str = Field(default="./assets/images/car-wash.jpg", max_length=255)


class ServiceUpdateIn(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[Literal["car", "bike", "both"]] = None
    type: Optional[Literal["base", "addon"]] = None
    price: Optional[Decimal] = Field(default=None, ge=0)
    clearPrice: bool = False
    durationMin: Optional[int] = Field(default=None, ge=5, le=240)
    description: Optional[str] = Field(default=None, max_length=1000)
    highlights: Optional[list[str]] = None
    active: Optional[bool] = None


# --- Bookings ---
class CoordsIn(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)


class BookingCreateIn(BaseModel):
    customerName: str = Field(..., min_length=2, max_length=160)
    mobile: str
    vehicleType: Literal["car", "bike"]
    vehicleModel: str = Field(..., min_length=2, max_length=160)
    registration: str = Field(default="", max_length=40)
    serviceIds: list[str] = Field(..., min_length=1)
    date: date
    timeSlot: str
    address: str = Field(..., min_length=5, max_length=600)
    landmark: str = Field(default="", max_length=255)
    coords: Optional[CoordsIn] = None
    instructions: str = Field(default="", max_length=600)
    paymentMethod: PaymentMethod
    waterAcknowledged: bool

    @field_validator("mobile")
    @classmethod
    def val_mobile(cls, v: str) -> str:
        return _clean_mobile(v)

    @field_validator("timeSlot")
    @classmethod
    def val_slot(cls, v: str) -> str:
        if v not in TIME_SLOTS:
            raise ValueError("Invalid time slot selected.")
        return v

    @field_validator("waterAcknowledged")
    @classmethod
    def val_water(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Water connection requirement must be acknowledged.")
        return v


class BookingLookupIn(BaseModel):
    ref: str = Field(..., min_length=4, max_length=40)
    mobile: str

    @field_validator("mobile")
    @classmethod
    def val_mobile(cls, v: str) -> str:
        return _clean_mobile(v)


class CancellationRequestIn(BaseModel):
    mobile: str
    reason: str = Field(default="", max_length=500)

    @field_validator("mobile")
    @classmethod
    def val_mobile(cls, v: str) -> str:
        return _clean_mobile(v)


class RescheduleRequestIn(BaseModel):
    mobile: str
    newDate: date
    newTimeSlot: str
    reason: str = Field(default="", max_length=500)

    @field_validator("mobile")
    @classmethod
    def val_mobile(cls, v: str) -> str:
        return _clean_mobile(v)

    @field_validator("newTimeSlot")
    @classmethod
    def val_slot(cls, v: str) -> str:
        if v not in TIME_SLOTS:
            raise ValueError("Invalid time slot selected.")
        return v


class BookingServiceSnapshotOut(BaseModel):
    id: str
    name: str
    price: Optional[float] = None


class PendingRequestOut(BaseModel):
    id: str
    type: Literal["cancel", "reschedule"]
    reason: str
    newDate: Optional[str] = None
    newTimeSlot: Optional[str] = None
    requestedAt: str


class BookingOut(BaseModel):
    ref: str
    createdAt: str
    customerName: str
    mobile: str
    vehicleType: Literal["car", "bike"]
    vehicleModel: str
    registration: str
    servicesSnapshot: list[BookingServiceSnapshotOut]
    totalSnapshot: Optional[float] = None
    date: str
    timeSlot: str
    address: str
    landmark: str
    coords: Optional[dict[str, float]] = None
    paymentMethod: PaymentMethod
    paymentStatus: PaymentStatus
    paymentNote: str = ""
    status: BookingStatus
    communicationStatus: CommStatus
    instructions: str
    adminNote: str
    pendingRequest: Optional[PendingRequestOut] = None


# --- Admin ---
class AdminLoginIn(BaseModel):
    """Accepts either Argon2id email/password (SQL mode) or a Firebase ID token."""

    email: Optional[str] = Field(default=None, min_length=4, max_length=255)
    password: Optional[str] = Field(default=None, min_length=4, max_length=200)
    idToken: Optional[str] = Field(default=None, min_length=10)


class AdminUserOut(BaseModel):
    id: str
    email: str
    fullName: str
    role: str


class AdminLoginOut(BaseModel):
    token: str
    expiresAt: datetime
    admin: AdminUserOut


class AdminBookingUpdateIn(BaseModel):
    status: Optional[BookingStatus] = None
    communicationStatus: Optional[CommStatus] = None
    paymentStatus: Optional[PaymentStatus] = None
    paymentNote: Optional[str] = Field(default=None, max_length=255)
    adminNote: Optional[str] = Field(default=None, max_length=600)


class ResolveRequestIn(BaseModel):
    approve: bool
    note: str = Field(default="", max_length=500)


class ToggleBlockedSlotIn(BaseModel):
    date: date
    timeSlot: str
    reason: str = Field(default="Blocked by admin", max_length=255)

    @field_validator("timeSlot")
    @classmethod
    def val_slot(cls, v: str) -> str:
        if v not in TIME_SLOTS:
            raise ValueError("Invalid time slot selected.")
        return v
