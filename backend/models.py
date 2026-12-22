from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class JobRole(BaseModel):
    id: str
    title: str
    level: str
    duration: str
    icon: str
    description: str
    skills: list[str]


class UserSignup(BaseModel):
    name: str = Field(min_length=1)
    email: EmailStr
    password: str = Field(min_length=8)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthPayload(BaseModel):
    access_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    otp: str


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str = Field(min_length=8)


class MessageResponse(BaseModel):
    message: str


class ResumeInfo(BaseModel):
    filename: str
    content_type: str
    uploaded_at: datetime


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    picture: str | None = None
    auth_provider: str
    resume: ResumeInfo | None = None


class JobRecommendation(BaseModel):
    title: str
    match_reason: str
    matched_role_id: str | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ChatMessage(BaseModel):
    role: str
    content: str


class InterviewStartRequest(BaseModel):
    role_id: str


class InterviewStartResponse(BaseModel):
    interview_id: str


class InterviewRespondRequest(BaseModel):
    interview_id: str
    role_id: str
    history: list[ChatMessage] = []
    message: str
    is_intro: bool = False


class CategoryScores(BaseModel):
    technical_knowledge: int
    problem_solving: int
    communication_skills: int
    answer_relevance: int
    depth_of_knowledge: int
    practical_experience: int
    confidence_clarity: int
    adaptability: int


class QuestionAnalysis(BaseModel):
    question: str
    answer: str
    score: int
    did_well: str
    improve: str
    ideal_answer: str


class InterviewFeedback(BaseModel):
    overall_score: int
    performance_level: str
    summary: str
    strengths: list[str]
    weaknesses: list[str]
    category_scores: CategoryScores
    question_analysis: list[QuestionAnalysis]
    learning_topics: list[str]
    readiness_level: str
    strongest_skill: str
    biggest_improvement_area: str
    final_feedback: str


class CommunicationAnalytics(BaseModel):
    avg_response_time_seconds: float
    speaking_pace_wpm: float
    filler_word_count: int
    filler_word_rate: float
    avg_words_per_answer: float
    conciseness_label: str
    clarity_label: str
    clarity_score: int


class TranscriptMessage(BaseModel):
    role: str
    content: str
    at: datetime


class InterviewSummary(BaseModel):
    id: str
    role_id: str
    role_title: str
    status: str
    started_at: datetime
    ended_at: datetime | None = None
    duration_seconds: int | None = None
    question_count: int
    overall_score: int | None = None


class InterviewDetail(InterviewSummary):
    messages: list[TranscriptMessage]
    feedback: InterviewFeedback | None = None
    communication: CommunicationAnalytics | None = None
    target_question_count: int
    # True while feedback for an interview ended mid-call is still being
    # generated; the feedback page polls until it flips back to False.
    feedback_pending: bool = False
