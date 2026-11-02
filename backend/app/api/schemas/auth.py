"""Pydantic schemas for auth endpoints."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator

from app.services.auth.security import validate_password_strength


class RegisterRequest(BaseModel):
    """Request body for POST /auth/register."""

    email: EmailStr
    password: str

    @field_validator("password")
    @classmethod
    def password_is_strong(cls, v: str) -> str:
        errors = validate_password_strength(v)
        if errors:
            raise ValueError("; ".join(errors))
        return v


class LoginRequest(BaseModel):
    """Request body for POST /auth/login."""

    email: EmailStr
    password: str


class ChangePasswordRequest(BaseModel):
    """Request body for POST /auth/change-password."""

    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def new_password_is_strong(cls, v: str) -> str:
        errors = validate_password_strength(v)
        if errors:
            raise ValueError("; ".join(errors))
        return v


class UserResponse(BaseModel):
    """Public user profile returned by /auth/me."""

    id: str
    email: str
    timezone: str = "UTC"
    is_active: bool
    is_verified: bool

    model_config = {"from_attributes": True}


class SessionResponse(BaseModel):
    """A single active session (refresh token record)."""

    id: str
    created_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    """Generic success message."""

    message: str
