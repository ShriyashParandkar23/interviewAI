import { useState } from 'react'
import { Link } from 'react-router-dom'
import { requestPasswordReset, verifyResetOtp, resetPassword } from '../api/auth.js'
import './ForgotPassword.css'

function BrandMark() {
  return (
    <svg
      className="forgot-brand-mark"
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

export default function ForgotPassword() {
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function handleEmailSubmit(e) {
    e.preventDefault()
    if (!email) {
      setError('Please enter your email.')
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      await requestPasswordReset({ email })
      setInfo('If an account exists for that email, a verification code has been sent.')
      setStep('otp')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleOtpSubmit(e) {
    e.preventDefault()
    if (!otp || otp.length !== 6) {
      setError('Please enter the 6-digit code.')
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      await verifyResetOtp({ email, otp })
      setInfo('')
      setStep('reset')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResendCode() {
    setError('')
    setIsSubmitting(true)
    try {
      await requestPasswordReset({ email })
      setInfo('A new code has been sent.')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResetSubmit(e) {
    e.preventDefault()
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      await resetPassword({ email, otp, newPassword })
      setStep('done')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="forgot-page">
      <Link to="/" className="forgot-brand">
        <BrandMark />
        INTERVIEWAI
      </Link>

      <div className="forgot-card">
        {step === 'email' && (
          <>
            <div className="forgot-header">
              <span className="forgot-label">Reset password</span>
              <h1>Forgot your password?</h1>
              <p>Enter your email and we&apos;ll send you a verification code.</p>
            </div>

            <form className="forgot-form" onSubmit={handleEmailSubmit} noValidate>
              <div className="forgot-field">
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

              {error && (
                <p className="forgot-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="forgot-submit-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Sending…' : 'Send code'}
              </button>
            </form>
          </>
        )}

        {step === 'otp' && (
          <>
            <div className="forgot-header">
              <span className="forgot-label">Verify code</span>
              <h1>Check your email</h1>
              <p>Enter the 6-digit code we sent to {email}.</p>
            </div>

            <form className="forgot-form" onSubmit={handleOtpSubmit} noValidate>
              <div className="forgot-field">
                <label htmlFor="otp">Verification code</label>
                <input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  className="forgot-otp-input"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>

              {info && <p className="forgot-info">{info}</p>}
              {error && (
                <p className="forgot-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="forgot-submit-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Verifying…' : 'Verify code'}
              </button>

              <button
                type="button"
                className="forgot-link-btn"
                onClick={handleResendCode}
                disabled={isSubmitting}
              >
                Resend code
              </button>
            </form>
          </>
        )}

        {step === 'reset' && (
          <>
            <div className="forgot-header">
              <span className="forgot-label">New password</span>
              <h1>Set a new password</h1>
              <p>Choose a new password for your account.</p>
            </div>

            <form className="forgot-form" onSubmit={handleResetSubmit} noValidate>
              <div className="forgot-field">
                <label htmlFor="newPassword">New password</label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter a new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="forgot-field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              {error && (
                <p className="forgot-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="forgot-submit-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </>
        )}

        {step === 'done' && (
          <>
            <div className="forgot-header">
              <span className="forgot-label">Success</span>
              <h1>Password updated</h1>
              <p>You can now log in with your new password.</p>
            </div>
            <Link to="/login" className="forgot-submit-btn forgot-done-link">
              Back to login
            </Link>
          </>
        )}

        {step !== 'done' && (
          <p className="forgot-back-prompt">
            Remembered your password? <Link to="/login">Log in</Link>
          </p>
        )}
      </div>
    </main>
  )
}
