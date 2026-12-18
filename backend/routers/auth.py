import logging
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool

from database import users_collection
from deps import get_current_user, to_public_user
from email_utils import send_otp_email
from models import (
    ForgotPasswordRequest,
    GoogleAuthPayload,
    MessageResponse,
    ResetPasswordRequest,
    TokenResponse,
    UserLogin,
    UserPublic,
    UserSignup,
    VerifyOtpRequest,
)
from security import (
    create_access_token,
    generate_otp,
    hash_otp,
    hash_password,
    verify_otp_hash,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)

GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"

OTP_EXPIRY_MINUTES = 10
MAX_OTP_ATTEMPTS = 5
GENERIC_FORGOT_PASSWORD_MESSAGE = (
    "If an account exists for that email, a verification code has been sent."
)
INVALID_OTP_MESSAGE = "Invalid or expired code."


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


async def _require_valid_otp(user: dict, otp: str) -> None:
    reset_hash = user.get("reset_otp_hash")
    expires_at = user.get("reset_otp_expires_at")
    attempts = user.get("reset_otp_attempts", 0)

    if not reset_hash or not expires_at or attempts >= MAX_OTP_ATTEMPTS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_OTP_MESSAGE)

    if _utcnow() > expires_at:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_OTP_MESSAGE)

    if not verify_otp_hash(otp, reset_hash):
        await users_collection.update_one(
            {"_id": user["_id"]}, {"$inc": {"reset_otp_attempts": 1}}
        )
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_OTP_MESSAGE)


@router.post("/signup", response_model=TokenResponse)
async def signup(payload: UserSignup):
    existing = await users_collection.find_one({"email": payload.email})
    if existing:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "An account with this email already exists"
        )

    user_doc = {
        "name": payload.name,
        "email": payload.email,
        "password_hash": hash_password(payload.password),
        "picture": None,
        "auth_provider": "password",
        "created_at": datetime.now(timezone.utc),
    }
    result = await users_collection.insert_one(user_doc)
    user_doc["_id"] = result.inserted_id

    token = create_access_token(str(result.inserted_id))
    return TokenResponse(access_token=token, user=to_public_user(user_doc))


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin):
    user = await users_collection.find_one({"email": payload.email})
    if (
        not user
        or user.get("auth_provider") != "password"
        or not verify_password(payload.password, user["password_hash"])
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    token = create_access_token(str(user["_id"]))
    return TokenResponse(access_token=token, user=to_public_user(user))


@router.post("/google", response_model=TokenResponse)
async def google_login(payload: GoogleAuthPayload):
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            GOOGLE_USERINFO_URL, params={"access_token": payload.access_token}
        )

    if resp.status_code != 200:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid Google access token")

    info = resp.json()
    email = info.get("email")
    if not email:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Google account has no email"
        )

    user = await users_collection.find_one({"email": email})

    if user is None:
        user_doc = {
            "name": info.get("name", email),
            "email": email,
            "password_hash": None,
            "picture": info.get("picture"),
            "auth_provider": "google",
            "created_at": datetime.now(timezone.utc),
        }
        result = await users_collection.insert_one(user_doc)
        user_doc["_id"] = result.inserted_id
        user = user_doc
    elif user.get("auth_provider") != "google":
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This email is already registered with a password. Please log in with your password instead.",
        )

    token = create_access_token(str(user["_id"]))
    return TokenResponse(access_token=token, user=to_public_user(user))


@router.get("/me", response_model=UserPublic)
async def me(current_user: UserPublic = Depends(get_current_user)):
    return current_user


@router.post("/forgot-password", response_model=MessageResponse)
async def forgot_password(payload: ForgotPasswordRequest):
    user = await users_collection.find_one({"email": payload.email})

    if user and user.get("auth_provider") == "password":
        otp = generate_otp()
        await users_collection.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "reset_otp_hash": hash_otp(otp),
                    "reset_otp_expires_at": _utcnow()
                    + timedelta(minutes=OTP_EXPIRY_MINUTES),
                    "reset_otp_attempts": 0,
                }
            },
        )
        try:
            await run_in_threadpool(send_otp_email, user["email"], user["name"], otp)
        except Exception:
            logger.exception("Failed to send password reset email to %s", user["email"])

    return MessageResponse(message=GENERIC_FORGOT_PASSWORD_MESSAGE)


@router.post("/verify-otp", response_model=MessageResponse)
async def verify_otp(payload: VerifyOtpRequest):
    user = await users_collection.find_one({"email": payload.email})
    if not user:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_OTP_MESSAGE)

    await _require_valid_otp(user, payload.otp)
    return MessageResponse(message="Code verified. You can now set a new password.")


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(payload: ResetPasswordRequest):
    user = await users_collection.find_one({"email": payload.email})
    if not user:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_OTP_MESSAGE)

    await _require_valid_otp(user, payload.otp)

    await users_collection.update_one(
        {"_id": user["_id"]},
        {
            "$set": {"password_hash": hash_password(payload.new_password)},
            "$unset": {
                "reset_otp_hash": "",
                "reset_otp_expires_at": "",
                "reset_otp_attempts": "",
            },
        },
    )
    return MessageResponse(message="Password updated. You can now log in.")
