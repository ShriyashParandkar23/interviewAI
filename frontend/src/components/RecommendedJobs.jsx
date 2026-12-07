import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchJobRecommendations } from '../api/jobs.js'
import { useAuth } from '../auth/AuthContext.jsx'
import '../mono-ui.css'
import './RecommendedJobs.css'

export default function RecommendedJobs() {
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const [status, setStatus] = useState('loading')
  const [jobs, setJobs] = useState([])

  useEffect(() => {
    if (!user?.resume) return
    let cancelled = false

    setStatus('loading')
    fetchJobRecommendations(token)
      .then((data) => {
        if (cancelled) return
        setJobs(data)
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [token, user?.resume])

  if (!user?.resume) return null

  return (
    <section className="recommended-jobs">
      <h2>Recommended for your resume</h2>
      <p className="recommended-jobs-sub">
        Based on {user.resume.filename}, here are roles that fit your
        background.
      </p>

      {status === 'loading' && (
        <p className="landing-status">Finding roles that fit your resume…</p>
      )}

      {status === 'error' && (
        <p className="landing-status landing-status-error">
          Couldn&apos;t load recommendations right now.
        </p>
      )}

      {status === 'ready' && (
        <div className="recommended-jobs-grid">
          {jobs.map((job) => (
            <article key={job.title} className="recommended-job-card mono-card">
              <h3>{job.title}</h3>
              <p>{job.match_reason}</p>
              <button
                type="button"
                className="mono-pill mono-pill-dark recommended-job-cta"
                onClick={() =>
                  navigate(
                    `/interview/${
                      job.matched_role_id ??
                      `custom:${encodeURIComponent(job.title)}`
                    }`
                  )
                }
              >
                Practice this role
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
