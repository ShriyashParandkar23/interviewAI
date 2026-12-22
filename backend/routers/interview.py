import json
import logging
import re
from datetime import datetime
from urllib.parse import unquote

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from config import settings
from database import interviews_collection, users_collection
from deps import get_current_user
from job_roles_data import JOB_ROLES
from llm import llm_client, llm_trace
from models import (
    CategoryScores,
    CommunicationAnalytics,
    InterviewDetail,
    InterviewFeedback,
    InterviewRespondRequest,
    InterviewStartRequest,
    InterviewStartResponse,
    InterviewSummary,
    QuestionAnalysis,
    UserPublic,
)

logger = logging.getLogger("interviewai.interview")

router = APIRouter(prefix="/api/interview", tags=["interview"])

# Target number of main interview questions before the AI wraps up, plus a
# hard cap (safety net if the model doesn't emit the completion token) and
# an absolute wall-clock limit so no interview runs long.
QUESTION_TARGET = 5
HARD_CAP = QUESTION_TARGET + 2
MAX_DURATION_MINUTES = 10

COMPLETE_TOKEN = "<<INTERVIEW_COMPLETE>>"
CONTROL_DELIM = "\n@@INTERVIEW_CTRL@@\n"

FILLER_WORDS = [
    "um", "uh", "like", "actually", "basically", "literally",
    "you know", "i mean", "kind of", "sort of", "right", "well",
]


CUSTOM_ROLE_PREFIX = "custom:"


class _CustomRole:
    """A role suggested by the resume-based recommender that isn't one of
    the curated JOB_ROLES. Carries just enough shape (id/title/skills) for
    the interview prompt and feedback code to treat it like a JobRole."""

    def __init__(self, role_id: str, title: str):
        self.id = role_id
        self.title = title
        self.skills: list[str] = []


def _get_role(role_id: str):
    if role_id.startswith(CUSTOM_ROLE_PREFIX):
        title = unquote(role_id[len(CUSTOM_ROLE_PREFIX):]).strip()
        if not title:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Role not found")
        return _CustomRole(role_id, title)

    role = next((r for r in JOB_ROLES if r.id == role_id), None)
    if role is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Role not found")
    return role


def _build_system_prompt(
    role,
    candidate_name: str,
    resume_text: str | None,
    question_count: int,
    wrap_up: bool,
    wrap_up_reason: str,
) -> str:
    skills_line = (
        f"Relevant skills for this role: {', '.join(role.skills)}\n"
        if role.skills
        else ""
    )
    prompt = f"""
You are an experienced, friendly but rigorous interviewer conducting a
mock interview for a {role.title} position with {candidate_name}.
{skills_line}
CRITICAL RULES (follow all of these, every single message):
1. Ask EXACTLY ONE question per message. Never stack multiple questions,
   and never add a second question as a follow-up in the same message.
   Your message must contain only one question mark total.
2. Keep each message short: at most 1-3 sentences of reaction or context,
   then a single question.
3. Never interrogate the same narrow topic more than twice in a row. If
   the candidate's second answer on a topic is still vague or repeats
   itself, do not ask a third time — move on to a clearly different
   topic instead.
4. Across the whole interview, rotate through different question
   categories instead of staying on one thread:
   - Background / introduction
   - Resume-based (ask about a SPECIFIC project, employer, or skill
     mentioned in their resume, when one is provided)
   - Technical / skills-based
   - Problem-solving or scenario-based ("how would you approach...")
   - Behavioural (teamwork, conflict, ownership, handling failure)
5. Be a strict interviewer: challenge vague or buzzword-heavy answers,
   but per rule 3, don't loop on it.
6. Never answer your own question or provide the solution for the
   candidate.

INTERVIEW FLOW:
- Your very first message only: greet {candidate_name} briefly and ask
  them to introduce themselves.
- After that, ask about {QUESTION_TARGET} more questions total, one per
  message, covering a mix of the categories above.

STAYING ON TRACK (non-serious candidates):
- If the candidate's reply is clearly NOT a genuine attempt at the
  interview — joking around, trolling, timepass, random chatter, nonsense,
  or deliberately unrelated replies — do not play along.
- The first time it happens: in one short sentence, politely remind them
  this is an interview, then repeat or rephrase your question.
- If it happens again at any later point: end the interview immediately.
  Reply with one or two sentences only — thank them for their time and
  say the interview is over. Do NOT ask another question and do NOT ask
  whether they have any questions for you. End your reply with the exact
  literal token {COMPLETE_TOKEN} alone on its own final line. Never mention
  this token to the candidate.
- Weak, short, nervous, wrong or "I don't know" answers are genuine
  attempts — never end the interview for those. Speech-to-text can also
  garble words; an on-topic answer with odd wording is still genuine.
"""

    if resume_text:
        prompt += f"""

CANDIDATE RESUME:
{resume_text}

Use specific details from this resume — real project names, employers,
and technologies — to ask targeted questions. Investigate claims rather
than assuming they're accurate. Spread questions across different parts
of the resume instead of drilling into only one project or skill.
"""
    else:
        prompt += """

No resume was provided, so base your questions on what the candidate
tells you about their background plus general questions for this role.
"""

    if wrap_up:
        prompt += f"""

INTERVIEW PROGRESS — WRAP UP NOW:
- {wrap_up_reason}
- Do not ask any further interview questions.
- In this message: optionally ask in one short sentence if the candidate
  has any final questions for you, thank them for their time, and
  formally close the interview.
- End your reply with the exact literal token {COMPLETE_TOKEN} alone on
  its own final line. Never mention this token to the candidate.
"""
    else:
        remaining = max(QUESTION_TARGET - question_count, 1)
        prompt += f"""

INTERVIEW PROGRESS:
- The candidate has answered {question_count} question(s) so far.
- Ask ONE more question now. Roughly {remaining} question(s) remain
  before wrap-up — prefer a category you haven't covered yet.
"""

    return prompt.strip()


def _extract_json_object(raw: str) -> dict:
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        raise ValueError("No JSON object found in feedback response")
    return json.loads(match.group(0))


def _extract_qa_pairs(messages: list[dict]) -> list[tuple[str, str]]:
    pairs: list[tuple[str, str]] = []
    pending_question: str | None = None
    for m in messages:
        if m["role"] == "assistant":
            pending_question = m["content"]
        elif m["role"] == "user" and pending_question is not None:
            pairs.append((pending_question, m["content"]))
            pending_question = None
    return pairs


def _bucket_performance_level(score: int) -> str:
    if score >= 85:
        return "Excellent"
    if score >= 70:
        return "Good"
    if score >= 50:
        return "Fair"
    return "Needs Improvement"


def _bucket_readiness(score: int) -> str:
    if score >= 80:
        return "Advanced"
    if score >= 55:
        return "Intermediate"
    return "Beginner"


def _clamp_score(value, fallback: int) -> int:
    try:
        return max(0, min(100, int(value)))
    except (TypeError, ValueError):
        return fallback


async def _generate_feedback(
    role,
    candidate_name: str,
    messages: list[dict],
    user_id: str | None = None,
    interview_id: str | None = None,
) -> InterviewFeedback:
    pairs = _extract_qa_pairs(messages)

    transcript = "\n".join(
        f"{'Interviewer' if m['role'] == 'assistant' else candidate_name}: {m['content']}"
        for m in messages
    )
    numbered_pairs = "\n\n".join(
        f"Q{i + 1}: {q}\nA{i + 1}: {a}" for i, (q, a) in enumerate(pairs)
    )

    prompt = f"""
You are an expert technical interview assessor. Review this mock interview
transcript for a {role.title} position and evaluate the candidate,
{candidate_name}.

FULL TRANSCRIPT:
{transcript}

QUESTION / ANSWER PAIRS TO SCORE INDIVIDUALLY, IN ORDER:
{numbered_pairs if numbered_pairs else "(no answered questions)"}

Respond with ONLY a single valid JSON object (no markdown, no commentary)
with exactly this shape:
{{
  "overall_score": <integer 0-100>,
  "summary": "<2-4 sentence overall summary of performance>",
  "strengths": ["<short strength>", "..."],
  "weaknesses": ["<short weakness>", "..."],
  "category_scores": {{
    "technical_knowledge": <0-100>,
    "problem_solving": <0-100>,
    "communication_skills": <0-100>,
    "answer_relevance": <0-100>,
    "depth_of_knowledge": <0-100>,
    "practical_experience": <0-100>,
    "confidence_clarity": <0-100>,
    "adaptability": <0-100>
  }},
  "question_analysis": [
    {{"score": <0-100>, "did_well": "<short>", "improve": "<short>", "ideal_answer": "<short, key points expected>"}}
    /* exactly {len(pairs)} item(s), one per numbered Q/A pair above, same order */
  ],
  "learning_topics": ["<topic to revise>", "..."],
  "strongest_skill": "<short phrase>",
  "biggest_improvement_area": "<short phrase>",
  "final_feedback": "<2-3 sentence closing feedback addressed to the candidate>"
}}

Base everything strictly on the candidate's actual answers. Be honest and
specific, not generically positive. If the candidate gave vague, repeated,
or evasive answers, reflect that clearly in the scores and feedback.
"""

    with llm_trace("interview-feedback", user_id=user_id, session_id=interview_id):
        response = await llm_client.chat.completions.create(
            model=settings.llm_model,
            messages=[{"role": "user", "content": prompt.strip()}],
            name="interview-feedback",
        )
    raw = response.choices[0].message.content or ""
    data = _extract_json_object(raw)

    overall_score = _clamp_score(data.get("overall_score"), 0)

    qa_raw = data.get("question_analysis") or []
    question_analysis = []
    for i, (q, a) in enumerate(pairs):
        item = qa_raw[i] if i < len(qa_raw) else {}
        question_analysis.append(
            QuestionAnalysis(
                question=q,
                answer=a,
                score=_clamp_score(item.get("score"), overall_score),
                did_well=str(item.get("did_well") or "").strip(),
                improve=str(item.get("improve") or "").strip(),
                ideal_answer=str(item.get("ideal_answer") or "").strip(),
            )
        )

    cat = data.get("category_scores") or {}
    category_scores = CategoryScores(
        technical_knowledge=_clamp_score(cat.get("technical_knowledge"), overall_score),
        problem_solving=_clamp_score(cat.get("problem_solving"), overall_score),
        communication_skills=_clamp_score(cat.get("communication_skills"), overall_score),
        answer_relevance=_clamp_score(cat.get("answer_relevance"), overall_score),
        depth_of_knowledge=_clamp_score(cat.get("depth_of_knowledge"), overall_score),
        practical_experience=_clamp_score(cat.get("practical_experience"), overall_score),
        confidence_clarity=_clamp_score(cat.get("confidence_clarity"), overall_score),
        adaptability=_clamp_score(cat.get("adaptability"), overall_score),
    )

    return InterviewFeedback(
        overall_score=overall_score,
        performance_level=_bucket_performance_level(overall_score),
        summary=str(data.get("summary") or "").strip(),
        strengths=[str(s).strip() for s in (data.get("strengths") or [])][:8],
        weaknesses=[str(s).strip() for s in (data.get("weaknesses") or [])][:8],
        category_scores=category_scores,
        question_analysis=question_analysis,
        learning_topics=[str(s).strip() for s in (data.get("learning_topics") or [])][:8],
        readiness_level=_bucket_readiness(overall_score),
        strongest_skill=str(data.get("strongest_skill") or "").strip(),
        biggest_improvement_area=str(data.get("biggest_improvement_area") or "").strip(),
        final_feedback=str(data.get("final_feedback") or "").strip(),
    )


def _compute_communication_analytics(messages: list[dict]) -> CommunicationAnalytics:
    timed_answers = []
    pending_question_at = None
    for m in messages:
        if m["role"] == "assistant":
            pending_question_at = m["at"]
        elif m["role"] == "user" and pending_question_at is not None:
            timed_answers.append((pending_question_at, m["at"], m["content"]))
            pending_question_at = None

    if not timed_answers:
        return CommunicationAnalytics(
            avg_response_time_seconds=0,
            speaking_pace_wpm=0,
            filler_word_count=0,
            filler_word_rate=0,
            avg_words_per_answer=0,
            conciseness_label="N/A",
            clarity_label="N/A",
            clarity_score=0,
        )

    response_times = [
        max((answered_at - asked_at).total_seconds(), 0.1)
        for asked_at, answered_at, _ in timed_answers
    ]
    avg_response_time = sum(response_times) / len(response_times)

    word_counts = [len(text.split()) for _, _, text in timed_answers]
    total_words = sum(word_counts)
    avg_words = total_words / len(word_counts)

    total_minutes = sum(response_times) / 60
    speaking_pace = total_words / total_minutes if total_minutes > 0 else 0

    filler_count = 0
    for _, _, text in timed_answers:
        lowered = f" {text.lower()} "
        for filler in FILLER_WORDS:
            filler_count += lowered.count(f" {filler} ")

    filler_rate = (filler_count / total_words * 100) if total_words else 0

    if avg_words < 25:
        conciseness_label = "Concise"
    elif avg_words < 70:
        conciseness_label = "Balanced"
    else:
        conciseness_label = "Verbose"

    clarity_score = max(0, min(100, round(100 - filler_rate * 4)))
    if clarity_score >= 80:
        clarity_label = "Clear"
    elif clarity_score >= 55:
        clarity_label = "Average"
    else:
        clarity_label = "Needs improvement"

    return CommunicationAnalytics(
        avg_response_time_seconds=round(avg_response_time, 1),
        speaking_pace_wpm=round(speaking_pace),
        filler_word_count=filler_count,
        filler_word_rate=round(filler_rate, 1),
        avg_words_per_answer=round(avg_words, 1),
        conciseness_label=conciseness_label,
        clarity_label=clarity_label,
        clarity_score=clarity_score,
    )


def _to_summary(doc: dict) -> InterviewSummary:
    feedback = doc.get("feedback")
    duration = None
    if doc.get("ended_at") and doc.get("started_at"):
        duration = int((doc["ended_at"] - doc["started_at"]).total_seconds())
    return InterviewSummary(
        id=str(doc["_id"]),
        role_id=doc["role_id"],
        role_title=doc["role_title"],
        status=doc["status"],
        started_at=doc["started_at"],
        ended_at=doc.get("ended_at"),
        duration_seconds=duration,
        question_count=doc.get("question_count", 0),
        overall_score=(feedback or {}).get("overall_score"),
    )


def _to_detail(doc: dict) -> InterviewDetail:
    summary = _to_summary(doc)
    feedback_doc = doc.get("feedback")
    communication_doc = doc.get("communication")
    return InterviewDetail(
        **summary.model_dump(),
        messages=[
            {"role": m["role"], "content": m["content"], "at": m["at"]}
            for m in doc.get("messages", [])
        ],
        feedback=InterviewFeedback(**feedback_doc) if feedback_doc else None,
        communication=(
            CommunicationAnalytics(**communication_doc) if communication_doc else None
        ),
        target_question_count=QUESTION_TARGET,
        feedback_pending=bool(doc.get("feedback_pending")),
    )


async def _get_owned_interview(interview_id: str, user_id: str) -> dict:
    try:
        oid = ObjectId(interview_id)
    except InvalidId:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")

    interview = await interviews_collection.find_one(
        {"_id": oid, "user_id": ObjectId(user_id)}
    )
    if not interview:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Interview not found")
    return interview


@router.post("/start", response_model=InterviewStartResponse)
async def start_interview(
    payload: InterviewStartRequest,
    current_user: UserPublic = Depends(get_current_user),
):
    role = _get_role(payload.role_id)

    doc = {
        "user_id": ObjectId(current_user.id),
        "role_id": role.id,
        "role_title": role.title,
        "status": "in_progress",
        "started_at": datetime.utcnow(),
        "ended_at": None,
        "question_count": 0,
        "messages": [],
        "feedback": None,
        "communication": None,
    }
    result = await interviews_collection.insert_one(doc)
    logger.info(
        "Interview started: id=%s user=%s role=%s",
        result.inserted_id,
        current_user.email,
        role.id,
    )
    return InterviewStartResponse(interview_id=str(result.inserted_id))


@router.get("", response_model=list[InterviewSummary])
async def list_interviews(current_user: UserPublic = Depends(get_current_user)):
    cursor = interviews_collection.find(
        {"user_id": ObjectId(current_user.id)}
    ).sort("started_at", -1)
    docs = await cursor.to_list(length=200)
    return [_to_summary(d) for d in docs]


@router.get("/{interview_id}", response_model=InterviewDetail)
async def get_interview(
    interview_id: str,
    current_user: UserPublic = Depends(get_current_user),
):
    doc = await _get_owned_interview(interview_id, current_user.id)
    return _to_detail(doc)


async def _build_results(
    role, candidate_name: str, messages: list[dict], user_id: str, interview_id: str
) -> dict:
    """Feedback + communication analytics for a finished interview, as a
    Mongo $set fragment. Each part is best-effort: a failure is logged and
    that part is simply left out."""
    results: dict = {}
    try:
        feedback = await _generate_feedback(
            role,
            candidate_name,
            messages,
            user_id=user_id,
            interview_id=interview_id,
        )
        results["feedback"] = feedback.model_dump()
    except Exception:
        logger.exception("Feedback generation failed for interview=%s", interview_id)
    try:
        communication = _compute_communication_analytics(messages)
        results["communication"] = communication.model_dump()
    except Exception:
        logger.exception(
            "Communication analytics failed for interview=%s", interview_id
        )
    return results


@router.post("/{interview_id}/end", response_model=InterviewSummary)
async def end_interview(
    interview_id: str,
    current_user: UserPublic = Depends(get_current_user),
):
    """The candidate hung up. Close the interview and, if they answered at
    least one question, score what they did answer.

    The status flip is atomic (matched on status == in_progress), so if this
    races with another /end call or with /respond finishing the interview,
    exactly one of them finalizes it.
    """
    doc = await _get_owned_interview(interview_id, current_user.id)
    has_answers = bool(_extract_qa_pairs(doc.get("messages", [])))
    claimed = await interviews_collection.find_one_and_update(
        {"_id": doc["_id"], "status": "in_progress"},
        {
            "$set": {
                "status": "abandoned",
                "ended_at": datetime.utcnow(),
                "feedback_pending": has_answers,
            }
        },
    )
    if claimed and has_answers:
        logger.info("Interview ended by candidate, scoring: id=%s", interview_id)
        role = _get_role(claimed["role_id"])
        results = await _build_results(
            role,
            current_user.name,
            claimed.get("messages", []),
            current_user.id,
            interview_id,
        )
        await interviews_collection.update_one(
            {"_id": doc["_id"]},
            {"$set": {**results, "feedback_pending": False}},
        )
    # Re-fetch so started_at/ended_at are both the naive UTC datetimes
    # Mongo round-trips, rather than mixing in a fresh value here.
    doc = await interviews_collection.find_one({"_id": doc["_id"]})
    return _to_summary(doc)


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

    role = _get_role(payload.role_id)
    interview = await _get_owned_interview(payload.interview_id, current_user.id)

    if interview["status"] != "in_progress":
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "This interview has already ended"
        )

    if not settings.llm_api_key:
        logger.error("LLM_API_KEY is not set — rejecting request")
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "LLM API key is not configured on the server",
        )

    user_doc = await users_collection.find_one({"_id": ObjectId(current_user.id)})
    resume_text = (user_doc.get("resume") or {}).get("text") if user_doc else None

    prior_count = interview.get("question_count", 0)
    new_count = prior_count if payload.is_intro else prior_count + 1

    elapsed_minutes = (datetime.utcnow() - interview["started_at"]).total_seconds() / 60
    wrap_up_by_time = (not payload.is_intro) and elapsed_minutes >= MAX_DURATION_MINUTES
    wrap_up_by_count = (not payload.is_intro) and new_count >= QUESTION_TARGET
    wrap_up = wrap_up_by_count or wrap_up_by_time
    wrap_up_reason = (
        "You are at the 10-minute time limit for this interview."
        if wrap_up_by_time
        else "The candidate has answered enough questions for this interview."
    )

    messages = [
        {
            "role": "system",
            "content": _build_system_prompt(
                role, current_user.name, resume_text, new_count, wrap_up, wrap_up_reason
            ),
        }
    ]
    messages += [{"role": m.role, "content": m.content} for m in payload.history]
    messages.append({"role": "user", "content": payload.message})

    async def generate():
        full_text = ""
        try:
            with llm_trace(
                "interview-turn",
                user_id=current_user.id,
                session_id=payload.interview_id,
            ):
                stream = await llm_client.chat.completions.create(
                    model=settings.llm_model,
                    messages=messages,
                    stream=True,
                    # Report token usage on streams (sent as a final chunk with
                    # no choices) so Langfuse can show tokens and cost.
                    stream_options={"include_usage": True},
                    name="interview-turn",
                )
                async for chunk in stream:
                    if not chunk.choices:
                        continue
                    delta = chunk.choices[0].delta.content
                    if delta:
                        full_text += delta
            logger.info("LLM reply received (%d chars)", len(full_text))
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
            return

        completed = (
            COMPLETE_TOKEN in full_text
            or new_count >= HARD_CAP
            or elapsed_minutes >= MAX_DURATION_MINUTES + 1
        )
        clean_text = full_text.replace(COMPLETE_TOKEN, "").strip()

        now = datetime.utcnow()
        new_messages = []
        if not payload.is_intro:
            new_messages.append(
                {"role": "user", "content": payload.message, "at": now}
            )
        new_messages.append({"role": "assistant", "content": clean_text, "at": now})

        update_set = {"question_count": new_count}

        if completed:
            transcript_messages = interview.get("messages", []) + new_messages
            update_set.update(
                await _build_results(
                    role,
                    current_user.name,
                    transcript_messages,
                    current_user.id,
                    payload.interview_id,
                )
            )
            update_set["status"] = "completed"
            update_set["ended_at"] = now

        # Only save if the interview is still live: if the candidate hung up
        # while this reply was being generated, /end has already closed and
        # scored it, and this late turn must not reopen or overwrite that.
        saved = await interviews_collection.update_one(
            {"_id": interview["_id"], "status": "in_progress"},
            {
                "$push": {"messages": {"$each": new_messages}},
                "$set": update_set,
            },
        )
        if saved.matched_count == 0:
            logger.info(
                "Interview %s ended during this reply; discarding it",
                payload.interview_id,
            )
            completed = True

        control = json.dumps(
            {"complete": completed, "interview_id": str(interview["_id"])}
        )
        yield clean_text + CONTROL_DELIM + control

    return StreamingResponse(generate(), media_type="text/plain")
