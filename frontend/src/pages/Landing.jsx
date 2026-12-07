import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { fetchRoles } from '../api/roles.js'
import { useAuth } from '../auth/AuthContext.jsx'
import RoleIcon from '../components/RoleIcon.jsx'
import ResumePrompt from '../components/ResumePrompt.jsx'
import RecommendedJobs from '../components/RecommendedJobs.jsx'
import '../mono-ui.css'
import './Landing.css'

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

export default function Landing() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [roles, setRoles] = useState([])
  const [status, setStatus] = useState('loading')
  const [showResumePrompt, setShowResumePrompt] = useState(false)

  useEffect(() => {
    if (!user) return
    const key = `resume_prompt_shown_${user.id}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    setShowResumePrompt(true)
  }, [user])

  useEffect(() => {
    let cancelled = false

    fetchRoles()
      .then((data) => {
        if (cancelled) return
        setRoles(data)
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="landing-page mono-page">
      <header className="mono-topbar">
        <Link to="/" className="mono-brand">
          <BrandMark />
          INTERVIEWAI
        </Link>
        <div className="mono-topbar-user">
          {user && <span className="mono-topbar-user-name">{user.name}</span>}
          <Link to="/profile" className="mono-topbar-link">
            Profile
          </Link>
          <button
            type="button"
            className="mono-topbar-link"
            onClick={() => {
              logout()
              navigate('/')
            }}
          >
            Log out
          </button>
        </div>
      </header>

      <main className="landing-main">
        <div className="landing-intro">
          <span className="mono-label">Pick your role</span>
          <h1>Choose a role to practice</h1>
          <p>
            Pick a job title below and start a mock interview with an AI
            interviewer tailored to that role.
          </p>
        </div>

        <RecommendedJobs />

        {status === 'loading' && (
          <p className="landing-status">Loading roles…</p>
        )}

        {status === 'error' && (
          <p className="landing-status landing-status-error">
            Couldn&apos;t load job roles. Is the backend running on{' '}
            {import.meta.env.VITE_API_URL ?? 'http://localhost:8000'}?
          </p>
        )}

        {status === 'ready' && (
          <div className="role-grid">
            {roles.map((role) => (
              <article key={role.id} className="role-card mono-card">
                <div className="role-card-top">
                  <span className="role-icon">
                    <RoleIcon name={role.icon} />
                  </span>
                  <span className="role-level">{role.level}</span>
                </div>

                <h2 className="role-title">{role.title}</h2>
                <p className="role-description">{role.description}</p>

                <ul className="role-skills">
                  {role.skills.map((skill) => (
                    <li key={skill} className="mono-chip">
                      {skill}
                    </li>
                  ))}
                </ul>

                <div className="role-card-footer">
                  <span className="role-duration">~{role.duration}</span>
                  <button
                    type="button"
                    className="mono-pill mono-pill-light"
                    onClick={() => navigate(`/interview/${role.id}`)}
                  >
                    Start interview
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {showResumePrompt && (
        <ResumePrompt onClose={() => setShowResumePrompt(false)} />
      )}
    </div>
  )
}
