from openai import AsyncOpenAI

from config import settings

llm_client = AsyncOpenAI(
    api_key=settings.llm_api_key or "unset",
    base_url=settings.llm_base_url,
    timeout=60.0,
)
