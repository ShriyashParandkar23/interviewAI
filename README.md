# InterviewAI

A full-stack mock interview practice app. Pick a job role, join a Google
Meet-style interview room with your camera and mic, and practice answering
questions from an AI interviewer — complete with live transcription and a
spoken voice reply.

## Features

- **Auth** — email/password signup & login, plus "Continue with Google",
  backed by MongoDB.
- **Role selection** — pick from a set of job roles (Frontend Developer,
  Backend Developer, Data Scientist, ML Engineer, DevOps Engineer, Product
  Manager, UX Designer, and more) to tailor the interview.
- **Interview room** — camera/mic on/off controls, a live transcript panel,
  and an AI interviewer that asks questions and follows up on your answers.
- **Speech in, speech out** — your answers are transcribed live in the
  browser (Web Speech API) and the AI's replies are read aloud (Web Speech
  Synthesis), with the transcript revealed in sync with the voice.
- **Practical turn-taking** — your speech is only sent to the AI after a
  3-second pause, so you can think between sentences without interrupting
  yourself.

## Tech stack

| Layer     | Stack |
|-----------|-------|
| Frontend  | React 19, Vite, React Router |
| Backend   | FastAPI, Motor (async MongoDB driver), PyJWT, bcrypt |
| Database  | MongoDB (Docker) |
| AI        | OpenAI SDK, pointed at Gemini's OpenAI-compatible endpoint (swappable to real OpenAI via env vars) |
| Browser APIs | `getUserMedia` (camera/mic), `SpeechRecognition` (live transcript), `SpeechSynthesis` (AI voice) — all free, no extra API keys |

## Project structure

```
InterviewAI/
├── backend/           FastAPI app, MongoDB models, auth, LLM integration
├── frontend/          React + Vite app
├── testingbackend/    Standalone script to sanity-check the LLM API key
└── DEVELOPER_SETUP.md Full setup walkthrough (MongoDB, JWT, Google OAuth)
```

## Quickstart

```bash
# 1. MongoDB
cd backend && docker compose up -d

# 2. Backend
source .venv/bin/activate
uvicorn main:app --reload --port 8000

# 3. Frontend (separate terminal)
cd frontend
pnpm dev
```

Open `http://localhost:5173`.

You'll need a few environment variables first — see
[`DEVELOPER_SETUP.md`](./DEVELOPER_SETUP.md) for the full walkthrough
(Google OAuth Client ID, JWT secret, Gemini API key).

## Notes

- Live transcription and speech synthesis rely on the Web Speech API, which
  is currently Chrome/Edge-only.
- The LLM provider is swappable via three env vars (`LLM_API_KEY`,
  `LLM_MODEL`, `LLM_BASE_URL`) — defaults to Gemini's free tier.
