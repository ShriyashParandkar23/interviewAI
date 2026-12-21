import json
import logging
import re

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status

from config import settings
from database import users_collection
from deps import get_current_user
from job_roles_data import JOB_ROLES
from llm import llm_client, llm_trace
from models import JobRecommendation, UserPublic

logger = logging.getLogger("interviewai.jobs")

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

MIN_RECOMMENDATIONS = 6
MAX_RECOMMENDATIONS = 10

SYSTEM_PROMPT = (
    "You are an experienced career advisor. Read the candidate's resume and "
    f"suggest between {MIN_RECOMMENDATIONS} and {MAX_RECOMMENDATIONS} distinct "
    "job titles that are a genuine fit for their skills and experience, ordered "
    "from most to least relevant. Respond with ONLY valid JSON, no markdown "
    'fences and no commentary, in exactly this shape: '
    '{"roles": [{"title": "Job Title", "match_reason": "one short sentence '
    'tied to specific resume details"}]}.'
)


def _match_role_id(title: str) -> str | None:
    lowered = title.strip().lower()
    for role in JOB_ROLES:
        role_title = role.title.lower()
        if role_title == lowered or role_title in lowered or lowered in role_title:
            return role.id
    return None


def _parse_roles(raw: str) -> list[dict]:
    text = re.sub(r"^```(json)?|```$", "", raw.strip(), flags=re.MULTILINE).strip()
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        logger.exception("Failed to parse job recommendations JSON: %s", raw)
        return []

    if isinstance(parsed, list):
        return parsed
    if isinstance(parsed, dict):
        for key in ("roles", "recommendations", "jobs"):
            value = parsed.get(key)
            if isinstance(value, list):
                return value
    return []


async def _generate_recommendations(
    resume_text: str, user_id: str | None = None
) -> list[JobRecommendation]:
    with llm_trace("job-recommendations", user_id=user_id):
        completion = await llm_client.chat.completions.create(
            model=settings.llm_model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Resume:\n{resume_text}"},
            ],
            temperature=0.4,
            name="job-recommendations",
        )
    raw = completion.choices[0].message.content or ""

    recommendations = []
    for item in _parse_roles(raw)[:MAX_RECOMMENDATIONS]:
        title = (item.get("title") or "").strip()
        reason = (item.get("match_reason") or "").strip()
        if not title:
            continue
        recommendations.append(
            JobRecommendation(
                title=title,
                match_reason=reason,
                matched_role_id=_match_role_id(title),
            )
        )
    return recommendations


@router.get("/recommendations", response_model=list[JobRecommendation])
async def get_recommendations(current_user: UserPublic = Depends(get_current_user)):
    user_doc = await users_collection.find_one({"_id": ObjectId(current_user.id)})
    resume = (user_doc or {}).get("resume") or {}
    resume_text = resume.get("text")

    if not resume_text:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Upload a resume first to get job recommendations",
        )

    cached = resume.get("recommendations")
    if cached:
        return [JobRecommendation(**item) for item in cached]

    if not settings.llm_api_key:
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "LLM API key is not configured on the server",
        )

    try:
        recommendations = await _generate_recommendations(
            resume_text, user_id=current_user.id
        )
    except Exception:
        logger.exception("Failed to generate job recommendations")
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Couldn't generate job recommendations right now. Please try again.",
        )

    if not recommendations:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Couldn't generate job recommendations right now. Please try again.",
        )

    await users_collection.update_one(
        {"_id": ObjectId(current_user.id)},
        {
            "$set": {
                "resume.recommendations": [r.model_dump() for r in recommendations]
            }
        },
    )

    return recommendations
