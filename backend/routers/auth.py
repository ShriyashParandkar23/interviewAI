from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, Depends, HTTPException, status

from database import users_collection
from deps import get_current_user, to_public_user
from models import (
    GoogleAuthPayload,
    TokenResponse,
    UserLogin,
    UserPublic,
    UserSignup,
)
from security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])

GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"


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
