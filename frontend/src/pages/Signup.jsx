import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useGoogleLogin } from '@react-oauth/google'
import { signup, loginWithGoogle } from '../api/auth.js'
import { useAuth } from '../auth/AuthContext.jsx'
import GoogleIcon from '../components/GoogleIcon.jsx'
import './Login.css'

function BrandMark() {
  return (
    <svg
      className="login-brand-mark"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M7.5 10v4M12 7v10M16.5 10v4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function Signup() {
  const navigate = useNavigate()
  const { login: setSession } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (!name || !email || !password) {
      setError('Please fill in your name, email, and password.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      const data = await signup({ name, email, password })
      setSession(data.access_token, data.user)
      navigate('/landing')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setError('')
      setIsGoogleLoading(true)
      try {
        const data = await loginWithGoogle(tokenResponse.access_token)
        setSession(data.access_token, data.user)
        navigate('/landing')
      } catch (err) {
        setError(err.message)
      } finally {
        setIsGoogleLoading(false)
      }
    },
    onError: () => {
      setError('Google sign-in failed. Please try again.')
      setIsGoogleLoading(false)
    },
  })

  return (
    <main className="login-page">
      <Link to="/" className="login-brand">
        <BrandMark />
        INTERVIEWAI
      </Link>

      <div className="login-card">
        <div className="login-header">
          <span className="login-label">Get started</span>
          <h1>Create your account</h1>
          <p>Start practicing interviews with InterviewAI.</p>
        </div>

        <button
          type="button"
          className="google-btn"
          onClick={() => {
            setIsGoogleLoading(true)
            googleLogin()
          }}
          disabled={isGoogleLoading}
        >
          <GoogleIcon />
          {isGoogleLoading ? 'Signing in…' : 'Continue with Google'}
        </button>

        <div className="divider">
          <span>OR SIGN UP WITH EMAIL</span>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Jane Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="password-input">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M12 6c-5 0-9.27 3.11-11 7.5 1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 9.11 17 6 12 6zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M3.28 2.22 2.22 3.28l3.1 3.1C3.6 7.94 2.08 9.88 1 12.25c1.73 4.39 6 7.5 11 7.5 1.9 0 3.68-.42 5.24-1.17l3.48 3.48 1.06-1.06L3.28 2.22zM12 17.5c-4 0-7.51-2.3-9.17-5.75.9-1.84 2.27-3.36 3.95-4.4l2.26 2.26a5 5 0 0 0 6.85 6.85l1.73 1.73c-1.68.84-3.55 1.31-5.62 1.31zm.9-5.15-3.65-3.65A5 5 0 0 1 12.9 12.35zM21 12.25c-.6 1.52-1.5 2.87-2.62 3.98l-1.17-1.17c.9-.87 1.63-1.92 2.13-3.06-1.66-3.45-5.17-5.75-9.17-5.75-.61 0-1.21.06-1.79.16L7.03 5.07C8.6 4.57 10.25 4.25 12 4.25c5 0 9.27 3.11 11 7.5-.25.63-.55 1.23-.9 1.79z"
                    />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="submit-btn" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Sign up'}
          </button>
        </form>

        <p className="signup-prompt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </main>
  )
}
