from langfuse import Langfuse, propagate_attributes
from langfuse.openai import AsyncOpenAI

from config import settings

# Langfuse tracing: every llm_client call is recorded (prompt, response, model,
# tokens, latency, cost, errors). Tracing is off unless both keys are set, so
# local dev and deploys without Langfuse keep working unchanged.
langfuse_enabled = bool(settings.langfuse_public_key and settings.langfuse_secret_key)

langfuse = Langfuse(
    public_key=settings.langfuse_public_key or None,
    secret_key=settings.langfuse_secret_key or None,
    base_url=settings.langfuse_base_url,
    environment=settings.langfuse_environment,
    tracing_enabled=langfuse_enabled,
)

llm_client = AsyncOpenAI(
    api_key=settings.llm_api_key or "unset",
    base_url=settings.llm_base_url,
    timeout=60.0,
)


def llm_trace(name: str, user_id: str | None = None, session_id: str | None = None):
    """Context manager that labels the LLM calls made inside it in Langfuse.

    name: which feature made the call; user_id: who; session_id: groups every
    call of one interview together. No-op when tracing is disabled.
    """
    return propagate_attributes(trace_name=name, user_id=user_id, session_id=session_id)
