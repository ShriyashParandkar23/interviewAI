import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchInterviews } from '../api/interview.js'
import { deleteResume, downloadResume, uploadResume } from '../api/resume.js'
import { useAuth } from '../auth/AuthContext.jsx'
import '../mono-ui.css'
import '../components/ResumePrompt.css'
import './Profile.css'

function BrandMark() {
  return (
    <svg className="mono-brand-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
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

const ACCEPT = '.pdf,.doc,.docx'
const MAX_SIZE = 10 * 1024 * 1024

function formatDate(isoString) {
  return new Date(isoString).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatDuration(seconds) {
  if (seconds == null) return '—'
  const minutes = Math.floor(seconds / 60)
  const secs = seconds % 60
  return minutes > 0 ? `${minutes}m ${secs}s` : `${secs}s`
}

function statusLabel(status) {
  if (status === 'completed') return 'Completed'
  if (status === 'abandoned') return 'Left early'
  return 'In progress'
}

export default function Profile() {
  const { token, user, updateUser } = useAuth()
  const fileInputRef = useRef(null)
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const [interviews, setInterviews] = useState([])
  const [interviewsStatus, setInterviewsStatus] = useState('loading')

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchInterviews(token)
      .then((data) => {
        if (cancelled) return
        setInterviews(data)
        setInterviewsStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setInterviewsStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const scoredInterviews = interviews.filter((iv) => iv.overall_score != null)
  const avgScore = scoredInterviews.length
    ? Math.round(
        scoredInterviews.reduce((sum, iv) => sum + iv.overall_score, 0) /
          scoredInterviews.length
      )
    : null
  const bestScore = scoredInterviews.length
    ? Math.max(...scoredInterviews.map((iv) => iv.overall_score))
    : null

  async function handleFileSelected(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError('')
    if (file.size > MAX_SIZE) {
      setError('That file is too large. Max size is 10MB.')
      return
    }

    setIsBusy(true)
    try {
      const updatedUser = await uploadResume(file, token)
      updateUser(updatedUser)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsBusy(false)
    }
  }

  async function handleDownload() {
    setError('')
    try {
      await downloadResume(token)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRemove() {
    setError('')
    setIsBusy(true)
    try {
      const updatedUser = await deleteResume(token)
      updateUser(updatedUser)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="profile-page mono-page">
      <header className="mono-topbar">
        <Link to="/landing" className="mono-brand">
          <BrandMark />
          INTERVIEWAI
        </Link>
        <div className="mono-topbar-user">
          {user && <span className="mono-topbar-user-name">{user.name}</span>}
          <Link to="/landing" className="mono-topbar-link">
            Back to roles
          </Link>
        </div>
      </header>

      <main className="profile-main">
        <span className="mono-label">Your account</span>
        <h1>Profile</h1>

        <section className="profile-card mono-card">
          <h2>Account</h2>
          <div className="profile-row">
            <span className="profile-label">Name</span>
            <span>{user?.name}</span>
          </div>
          <div className="profile-row">
            <span className="profile-label">Email</span>
            <span>{user?.email}</span>
          </div>
        </section>

        <section className="profile-card mono-card">
          <h2>Resume</h2>

          {user?.resume ? (
            <>
              <div className="profile-row">
                <span className="profile-label">File</span>
                <span>{user.resume.filename}</span>
              </div>
              <div className="profile-row">
                <span className="profile-label">Uploaded</span>
                <span>{formatDate(user.resume.uploaded_at)}</span>
              </div>

              <div className="profile-actions">
                <button
                  type="button"
                  className="resume-btn-ghost"
                  onClick={handleDownload}
                >
                  Download
                </button>
                <button
                  type="button"
                  className="resume-btn-ghost"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isBusy}
                >
                  Replace
                </button>
                <button
                  type="button"
                  className="resume-btn-danger"
                  onClick={handleRemove}
                  disabled={isBusy}
                >
                  Remove
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="profile-empty">
                You haven&apos;t uploaded a resume yet. Add one so the AI
                interviewer can tailor questions to your background.
              </p>
              <div className="profile-actions">
                <button
                  type="button"
                  className="resume-btn-primary"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isBusy}
                >
                  Upload resume
                </button>
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFileSelected}
            hidden
          />

          {error && (
            <p className="resume-prompt-error" role="alert">
              {error}
            </p>
          )}
        </section>

        <section className="profile-card mono-card">
          <h2>Interview history</h2>

          {interviewsStatus === 'loading' && (
            <p className="profile-empty">Loading your interviews…</p>
          )}

          {interviewsStatus === 'error' && (
            <p className="profile-empty">Couldn&apos;t load your interview history.</p>
          )}

          {interviewsStatus === 'ready' && (
            <>
              <div className="dashboard-stats">
                <div className="mono-stat">
                  <span className="mono-stat-value">{interviews.length}</span>
                  <span className="mono-stat-label">Interviews</span>
                </div>
                <div className="mono-stat">
                  <span className="mono-stat-value">
                    {avgScore != null ? avgScore : '—'}
                  </span>
                  <span className="mono-stat-label">Average score</span>
                </div>
                <div className="mono-stat">
                  <span className="mono-stat-value">
                    {bestScore != null ? bestScore : '—'}
                  </span>
                  <span className="mono-stat-label">Best score</span>
                </div>
              </div>

              {interviews.length === 0 ? (
                <p className="profile-empty">
                  You haven&apos;t taken any mock interviews yet. Pick a role
                  from the landing page to get started.
                </p>
              ) : (
                <ul className="dashboard-list">
                  {interviews.map((iv) => (
                    <li key={iv.id} className="dashboard-row">
                      <div className="dashboard-row-main">
                        <span className="dashboard-row-title">{iv.role_title}</span>
                        <span className="dashboard-row-meta">
                          {formatDate(iv.started_at)} ·{' '}
                          {formatDuration(iv.duration_seconds)} · {iv.question_count}{' '}
                          question{iv.question_count === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="dashboard-row-end">
                        <span
                          className={`mono-badge ${
                            iv.status === 'completed'
                              ? 'mono-badge-good'
                              : iv.status === 'abandoned'
                                ? 'mono-badge-warn'
                                : 'mono-badge-neutral'
                          }`}
                        >
                          {statusLabel(iv.status)}
                        </span>
                        <span className="dashboard-score">
                          {iv.overall_score != null ? `${iv.overall_score}/100` : '—'}
                        </span>
                        <Link
                          to={`/interview/${iv.id}/feedback`}
                          className="mono-topbar-link dashboard-view-link"
                        >
                          View
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  )
}
