# TODO / Product Readiness Notes

Running log of things that need action and gaps between "working demo" and
"real product." Update as items get done or new ones turn up.

## Pending — things you need to do

- [ ] **Set real Gmail SMTP credentials** in `backend/.env` so forgot-password
  emails actually send: `SMTP_USERNAME` (your Gmail address) and
  `SMTP_PASSWORD` (a 16-char **App Password** from Google Account → Security
  → 2-Step Verification → App Passwords, not your normal password). Until
  this is set, the forgot-password flow works end-to-end but silently fails
  to deliver the email (logged server-side only).
- [ ] After adding credentials, do one real end-to-end test: request a reset
  for a real account, confirm the email arrives, confirm the code works.
- [ ] Decide if Gmail SMTP is good enough long-term or if it should move to
  a transactional email provider (see "Email deliverability" below).
- [ ] Rotate `JWT_SECRET_KEY` and the `LLM_API_KEY` in `backend/.env` before
  any real deployment — the current dev values should be treated as
  disposable, not reused in production.

## Security flaws to fix before this is a real product

- **No email verification on signup.** Anyone can sign up with an email
  address they don't own — there's no confirmation step. Combined with
  forgot-password, this is the standard pattern a real product needs
  (verify-then-trust the email on file).
- **JWTs can't be revoked.** Sessions are stateless 7-day tokens
  (`backend/security.py`); resetting a password does not invalidate tokens
  already issued for that account. A stolen token keeps working until it
  expires even after a password reset. Needs either a token
  blocklist/allowlist, short-lived access tokens + refresh tokens, or a
  `password_changed_at` claim check.
- **No rate limiting anywhere** — login, signup, and forgot-password can all
  be hammered with no backoff (no `slowapi`/`fastapi-limiter` or similar in
  `pyproject.toml`). The OTP flow has a 5-attempt cap per code, but nothing
  stops someone from requesting a new code and trying again immediately, or
  brute-forcing login passwords.
- **JWT stored in `localStorage`** (`frontend/src/auth/AuthContext.jsx`) —
  readable by any injected script, so an XSS bug anywhere in the app becomes
  full account takeover. A real product would use an httpOnly cookie (with
  CSRF protection) instead.
- **Minimal password policy** — only an 8-character minimum
  (`backend/models.py`), no complexity/breach check (e.g. HaveIBeenPwned
  range API).
- **Google-only accounts can't set a password**, and the forgot-password
  flow intentionally no-ops for them — there's no path for a Google user to
  add email/password login as a backup.
- **No "change password while logged in"** feature — only the forgot-password
  path exists.
- **No audit trail** for security-relevant events (logins, failed logins,
  password resets, OTP attempts) — would matter for abuse investigation.
- **Secrets live in a plain `.env` file.** Fine for local dev (it's
  gitignored), but production needs real secret management (e.g. a cloud
  secrets manager), not a `.env` on a server.

## Engineering maturity gaps

- **No automated tests.** `testingbackend/` is a manual one-off script, not
  a test suite. There's no `pytest` (or similar) in `pyproject.toml`, and no
  frontend test runner either. No CI pipeline exists to run anything
  automatically on push/PR.
- **No ORM/schema enforcement on MongoDB.** Users and other documents are
  plain dicts (`backend/routers/auth.py` builds them by hand) — Pydantic
  only validates request/response shapes, not what's actually stored. A
  typo in a field name fails silently instead of at write time. Worth
  considering Beanie/ODM or at least a schema-validation layer.
- **No structured logging/error tracking** (e.g. Sentry) — right now errors
  just go to stdout via Python's `logging` module. In production you'd want
  to actually get paged/alerted.
- **No request rate/size limits globally** — resume upload has a 10MB cap
  (`backend/routers/resume.py`), but most other endpoints don't limit
  payload size or request rate.
- **`/` health check is a placeholder** (`{"message": "Hello World"}") —
  not something an orchestrator (k8s, load balancer) can use to judge
  readiness/liveness properly.
- **No deployment setup.** Only `docker-compose.yml` for local Mongo exists
  — no Dockerfile for the backend/frontend themselves, no CI/CD, no
  staging vs. production config split.

## Product/UX gaps worth considering

- **Email deliverability.** Gmail SMTP works for low volume but isn't meant
  for production transactional email — it's rate-limited by Google and more
  likely to land in spam. A real product should move to SES, SendGrid,
  Resend, or Postmark.
- **No resend cooldown on OTP requests** — a user (or attacker) can request
  a new code instantly and repeatedly; even a basic 30-60s cooldown would
  reduce spam/abuse.
- **No account lockout notification** — a user never finds out their account
  had repeated failed login or reset attempts.
- **No GDPR-style account deletion / data export.** If this collects resumes
  and interview transcripts, users will eventually ask to delete their data.
- **Accessibility and cross-browser testing haven't been done** on the
  restyled dark-mono UI — worth a pass with a screen reader and keyboard-only
  navigation at some point.
