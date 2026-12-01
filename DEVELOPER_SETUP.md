# Developer Setup — Auth (Login / Signup / Google)

This covers what was built, what's already working, and the one thing you
still need to provide: a Google OAuth Client ID.

## What's already done (nothing to do here)

- **MongoDB** runs in Docker via `backend/docker-compose.yml`. Already started
  on this machine, mapped to **port 27019** (27017 was taken by another
  project's Mongo container) — `mongodb://localhost:27019`.
- **JWT signing secret** was auto-generated and written to `backend/.env`
  (`JWT_SECRET_KEY`). You can rotate it any time (see below); nothing to fetch
  from anywhere for this one.
- Email/password signup + login work end-to-end against MongoDB right now,
  with no further setup.

## The one pending item: Google OAuth Client ID

Google Sign-In needs a **Client ID** issued by Google for this app. It's not
secret (it's compiled into the frontend bundle), but it has to come from your
own Google account because it's tied to the "Authorized JavaScript origins"
you register — i.e. your own `localhost:5173`.

### How to get it

1. Go to **https://console.cloud.google.com/** and sign in.
2. Create a new project (or pick an existing one) — top-left project
   dropdown → **New Project**.
3. Go to **APIs & Services → OAuth consent screen**.
   - User type: **External**.
   - Fill in app name, your email as support contact, and your email again
     under developer contact.
   - Scopes: the defaults (`openid`, `email`, `profile`) are enough — don't
     add anything else.
   - Under **Test users** (while the app is in "Testing" status), add the
     Google account(s) you'll log in with during development. **Without
     this, Google will block sign-in for any account that isn't listed**,
     since the app isn't verified/published.
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client
   ID**.
   - Application type: **Web application**.
   - Name: anything, e.g. "InterviewAI local dev".
   - **Authorized JavaScript origins**: add `http://localhost:5173`.
   - You don't need to add a redirect URI — the frontend uses Google's
     token-based sign-in flow, not a redirect.
   - Click **Create**. Copy the **Client ID** (ends in
     `.apps.googleusercontent.com`). You can ignore the Client Secret — it's
     not used anywhere in this setup.
5. Paste it into `frontend/.env`:
   ```
   VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   ```
6. Restart the frontend dev server (`pnpm dev`) so Vite picks up the new env
   var.

That's it — no backend env var needed for Google (the backend verifies the
token by calling Google's userinfo endpoint directly, no client ID/secret
required server-side).

## Running everything

```bash
# 1. MongoDB (if not already running)
cd backend
docker compose up -d

# 2. Backend
source .venv/bin/activate
uvicorn main:app --reload --port 8000

# 3. Frontend (separate terminal)
cd frontend
pnpm dev
```

Open `http://localhost:5173`.

## Testing checklist

- [ ] Sign up with email/password at `/signup` → redirects to `/landing`.
- [ ] Log out (button in the landing page topbar) → redirects to `/`.
- [ ] Log back in with the same email/password at `/`.
- [ ] Visiting `/landing` directly while logged out redirects to `/`.
- [ ] Once `VITE_GOOGLE_CLIENT_ID` is set: click **Continue with Google** →
      Google popup → redirects to `/landing` with your Google name shown in
      the topbar.

## Rotating the JWT secret (optional)

```bash
openssl rand -hex 32
```
Paste the output as `JWT_SECRET_KEY` in `backend/.env` and restart the
backend. This invalidates all existing login sessions (users just log in
again).

## Notes / things to know

- `backend/.env` and `frontend/.env` are both gitignored-aware:
  `backend/.env` is excluded from git; `frontend/.env` has no real secret in
  it (the Google Client ID is meant to be public), so it's fine as-is.
- The Docker MongoDB container has **no authentication** enabled — fine for
  local development, not something to expose publicly or use in production
  as configured.
- If you ever need to reset all users, you can drop the database:
  ```bash
  docker exec interviewai-mongo mongosh interviewai --quiet --eval "db.users.drop()"
  ```
