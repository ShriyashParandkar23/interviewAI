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


class UserPublic(BaseModel):
    id: str
    name: str
    email: EmailStr
    picture: str | None = None
    auth_provider: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ChatMessage(BaseModel):
    role: str
    content: str


class InterviewRespondRequest(BaseModel):
    role_id: str
    history: list[ChatMessage] = []
    message: str
