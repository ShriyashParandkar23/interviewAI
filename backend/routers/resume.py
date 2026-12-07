import logging
import os
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response

from database import users_collection
from deps import get_current_user, to_public_user
from models import UserPublic
from resume_parser import extract_resume_text

logger = logging.getLogger("interviewai.resume")

router = APIRouter(prefix="/api/resume", tags=["resume"])

ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx"}
MAX_RESUME_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("", response_model=UserPublic)
async def upload_resume(
    file: UploadFile = File(...),
    current_user: UserPublic = Depends(get_current_user),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if file.content_type not in ALLOWED_CONTENT_TYPES and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Only PDF, DOC, or DOCX files are supported",
        )

    contents = await file.read()
    if not contents:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The uploaded file is empty")
    if len(contents) > MAX_RESUME_SIZE:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Resume file is too large (max 10MB)"
        )

    resume_doc = {
        "filename": file.filename or "resume",
        "content_type": file.content_type or "application/octet-stream",
        "data": contents,
        "text": extract_resume_text(
            contents, file.content_type or "", file.filename or ""
        ),
        "uploaded_at": datetime.now(timezone.utc),
    }

    await users_collection.update_one(
        {"_id": ObjectId(current_user.id)}, {"$set": {"resume": resume_doc}}
    )
    logger.info("Resume uploaded for user=%s", current_user.email)

    user = await users_collection.find_one({"_id": ObjectId(current_user.id)})
    return to_public_user(user)


@router.get("/download")
async def download_resume(current_user: UserPublic = Depends(get_current_user)):
    user = await users_collection.find_one({"_id": ObjectId(current_user.id)})
    resume = user.get("resume") if user else None
    if not resume:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No resume uploaded")

    return Response(
        content=resume["data"],
        media_type=resume["content_type"],
        headers={
            "Content-Disposition": f'attachment; filename="{resume["filename"]}"'
        },
    )


@router.delete("", response_model=UserPublic)
async def delete_resume(current_user: UserPublic = Depends(get_current_user)):
    await users_collection.update_one(
        {"_id": ObjectId(current_user.id)}, {"$unset": {"resume": ""}}
    )
    logger.info("Resume removed for user=%s", current_user.email)

    user = await users_collection.find_one({"_id": ObjectId(current_user.id)})
    return to_public_user(user)
