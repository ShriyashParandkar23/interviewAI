import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from config import settings
from deps import get_current_user
from job_roles_data import JOB_ROLES
from llm import llm_client
from models import InterviewRespondRequest, UserPublic

logger = logging.getLogger("interviewai.interview")

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _build_system_prompt(role, candidate_name: str) -> str:
    return (
        f"You are a professional AI interviewer conducting a mock interview "
        f"for a {role.title} position with candidate {candidate_name}. "
        f"Relevant skills for this role: {', '.join(role.skills)}. "
        "Ask one focused interview question at a time, and naturally follow "
        "up on the candidate's previous answer rather than jumping topics "
        "at random. Keep each response to 2-4 sentences. Be professional "
        "and encouraging. Never answer your own question on the "
        "candidate's behalf."
    )


@router.post("/respond")
async def respond(
    payload: InterviewRespondRequest,
    current_user: UserPublic = Depends(get_current_user),
):
    logger.info(
        "Interview respond request: role_id=%s user=%s message_len=%d",
        payload.role_id,
        current_user.email,
        len(payload.message),
    )

    role = next((r for r in JOB_ROLES if r.id == payload.role_id), None)
    if role is None:
        logger.warning("Unknown role_id requested: %s", payload.role_id)
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Role not found")

    if not settings.llm_api_key:
        logger.error("LLM_API_KEY is not set — rejecting request")
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "LLM API key is not configured on the server",
        )

    messages = [
        {"role": "system", "content": _build_system_prompt(role, current_user.name)}
    ]
    messages += [{"role": m.role, "content": m.content} for m in payload.history]
    messages.append({"role": "user", "content": payload.message})

    async def generate():
        try:
            stream = await llm_client.chat.completions.create(
                model=settings.llm_model,
                messages=messages,
                stream=True,
            )
            chunk_count = 0
            async for chunk in stream:
                delta = chunk.choices[0].delta.content
                if delta:
                    chunk_count += 1
                    yield delta
            logger.info("LLM reply streamed successfully (%d chunks)", chunk_count)
        except Exception:
            logger.exception(
                "LLM call failed (model=%s, role_id=%s)",
                settings.llm_model,
                payload.role_id,
            )
            yield (
                "\n\n[Error contacting the AI interviewer — check the backend "
                "terminal for the full error]"
            )

    return StreamingResponse(generate(), media_type="text/plain")
