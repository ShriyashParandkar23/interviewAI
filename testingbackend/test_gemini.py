"""Quick standalone script to check the Gemini (or OpenAI-compatible) API key works.

Reuses the same LLM_API_KEY / LLM_MODEL / LLM_BASE_URL already configured in
backend/.env, so there's nothing to duplicate or paste in here.

Run it with the backend's virtualenv (already has `openai` + `python-dotenv`):
    cd backend && source .venv/bin/activate && python ../testingbackend/test_gemini.py
"""

from pathlib import Path

from dotenv import dotenv_values
from openai import APIStatusError, OpenAI

ENV_PATH = Path(__file__).resolve().parent.parent / "backend" / ".env"


def main():
    env = dotenv_values(ENV_PATH)
    api_key = env.get("LLM_API_KEY")
    base_url = env.get(
        "LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/"
    )
    model = env.get("LLM_MODEL", "gemini-3.6-flash")

    if not api_key:
        print(f"No LLM_API_KEY found in {ENV_PATH}")
        return

    print(f"model={model}")
    print(f"base_url={base_url}")
    print("Sending test message...\n")

    client = OpenAI(api_key=api_key, base_url=base_url, timeout=30.0)

    try:
        response = client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": "Say hello in exactly 5 words."}],
        )
        print("SUCCESS:")
        print(response.choices[0].message.content)
    except APIStatusError as exc:
        print(f"FAILED: HTTP {exc.status_code}")
        print(exc.body)
    except Exception as exc:
        print("FAILED:")
        print(f"{type(exc).__name__}: {exc}")


if __name__ == "__main__":
    main()
