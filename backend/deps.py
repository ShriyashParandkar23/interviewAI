from bson import ObjectId
from bson.errors import InvalidId
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from database import users_collection
from models import UserPublic
from security import decode_access_token

bearer_scheme = HTTPBearer()


def to_public_user(user: dict) -> UserPublic:
    return UserPublic(
        id=str(user["_id"]),
        name=user["name"],
        email=user["email"],
        picture=user.get("picture"),
        auth_provider=user["auth_provider"],
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> UserPublic:
    user_id = decode_access_token(credentials.credentials)
    if not user_id:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Invalid or expired token"
        )

    try:
        user = await users_collection.find_one({"_id": ObjectId(user_id)})
    except InvalidId:
        user = None

    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")

    return to_public_user(user)
