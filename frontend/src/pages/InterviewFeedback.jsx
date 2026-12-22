import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { endInterview, fetchInterview } from '../api/interview.js'
import { useAuth } from '../auth/AuthContext.jsx'
import '../mono-ui.css'
import './InterviewFeedback.css'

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

function scoreTier(score) {
  if (score >= 80) return 'great'
  if (score >= 60) return 'good'
  if (score >= 40) return 'fair'
  return 'weak'
}

function statusLabel(status) {
  if (status === 'completed') return 'Completed'
  if (status === 'abandoned') return 'Left early'
  return 'In progress'
}

const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 90_000

const CATEGORY_LABELS = {
  technical_knowledge: 'Technical Knowledge',
  problem_solving: 'Problem Solving',
  communication_skills: 'Communication Skills',
  answer_relevance: 'Answer Relevance',
  depth_of_knowledge: 'Depth of Knowledge',
  practical_experience: 'Practical Experience',
  confidence_clarity: 'Confidence & Clarity',
  adaptability: 'Adaptability',
}

function ScoreBar({ label, score }) {
  return (
    <div className="score-bar-row">
      <span className="score-bar-label">{label}</span>
      <div
        className="score-bar-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`score-bar-fill tier-${scoreTier(score)}`}
          style={{ width: `${Math.max(score, 2)}%` }}
        />
      </div>
      <span className="score-bar-value">{score}</span>
    </div>
  )
}

export default function InterviewFeedback() {
  const { interviewId } = useParams()
  const navigate = useNavigate()
  const { token } = useAuth()
  const [interview, setInterview] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [showTranscript, setShowTranscript] = useState(false)

  const transcriptRef = useRef(null)
  const learningRef = useRef(null)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

    // Arriving straight from a call the candidate hung up, the server may
    // still be scoring it: end it if it's somehow still open, then poll
    // until the feedback is ready (or give up and show what there is).
    async function load() {
      const deadline = Date.now() + POLL_TIMEOUT_MS
      let data = await fetchInterview(interviewId, token)
      if (data.status === 'in_progress') {
        await endInterview(interviewId, token).catch(() => {})
        data = await fetchInterview(interviewId, token)
      }
      while (
        !cancelled &&
        (data.status === 'in_progress' || data.feedback_pending) &&
        Date.now() < deadline
      ) {
        setStatus('generating')
        await sleep(POLL_INTERVAL_MS)
        if (cancelled) return
        data = await fetchInterview(interviewId, token)
      }
      if (cancelled) return
      setInterview(data)
      setStatus('ready')
    }

    load().catch((err) => {
      if (cancelled) return
      setError(err.message)
      setStatus('error')
    })
    return () => {
      cancelled = true
    }
  }, [interviewId, token])

  function scrollTo(ref, expand) {
    if (expand) setShowTranscript(true)
    requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const feedback = interview?.feedback
  const comms = interview?.communication

  return (
    <div className="feedback-page mono-page">
      <header className="mono-topbar feedback-no-print">
        <Link to="/landing" className="mono-brand">
          <BrandMark />
          INTERVIEWAI
        </Link>
        <div className="mono-topbar-user">
          <Link to="/profile" className="mono-topbar-link">
            All interviews
          </Link>
        </div>
      </header>

      <main className="feedback-main">
        {status === 'loading' && <p className="feedback-status">Loading feedback…</p>}
        {status === 'generating' && (
          <p className="feedback-status">Generating your feedback… this takes a few seconds.</p>
        )}

        {status === 'error' && (
          <p className="feedback-status feedback-status-error">{error}</p>
        )}

        {status === 'ready' && interview && (
          <>
            <p className="feedback-doc-title feedback-print-only">
              AI Interview – Final Results Dashboard
            </p>

            {/* 1. Interview Overview */}
            <section className="feedback-card mono-card" id="overview">
              <div className="feedback-overview-top">
                <div>
                  <p className="feedback-eyebrow">Interview overview</p>
                  <h1>{interview.role_title}</h1>
                </div>
                <span
                  className={`mono-badge ${
                    interview.status === 'completed'
                      ? 'mono-badge-good'
                      : interview.status === 'abandoned'
                        ? 'mono-badge-warn'
                        : 'mono-badge-neutral'
                  }`}
                >
                  {statusLabel(interview.status)}
                </span>
              </div>

              <dl className="overview-grid">
                <div className="overview-item">
                  <dt>Job role</dt>
                  <dd>{interview.role_title}</dd>
                </div>
                <div className="overview-item">
                  <dt>Interview date</dt>
                  <dd>{formatDate(interview.started_at)}</dd>
                </div>
                <div className="overview-item">
                  <dt>Interview duration</dt>
                  <dd>{formatDuration(interview.duration_seconds)}</dd>
                </div>
                <div className="overview-item">
                  <dt>Total questions</dt>
                  <dd>{interview.target_question_count}</dd>
                </div>
                <div className="overview-item">
                  <dt>Questions answered</dt>
                  <dd>{interview.question_count}</dd>
                </div>
                {feedback && (
                  <>
                    <div className="overview-item">
                      <dt>Overall score</dt>
                      <dd>{feedback.overall_score}/100</dd>
                    </div>
                    <div className="overview-item">
                      <dt>Performance level</dt>
                      <dd>{feedback.performance_level}</dd>
                    </div>
                  </>
                )}
              </dl>
            </section>

            {feedback ? (
              <>
                {/* 2. Overall Performance */}
                <section className="feedback-card mono-card" id="performance">
                  <h2>Overall performance</h2>
                  <div className="score-bar-list">
                    {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                      <ScoreBar
                        key={key}
                        label={label}
                        score={feedback.category_scores[key]}
                      />
                    ))}
                  </div>
                </section>

                {/* 3. AI-Generated Interview Summary */}
                <section className="feedback-card mono-card" id="summary">
                  <h2>AI-generated interview summary</h2>
                  <p className="feedback-summary">{feedback.summary}</p>
                </section>

                {/* 4 & 5. Strengths / Areas for Improvement */}
                <div className="feedback-columns">
                  <section className="feedback-card mono-card" id="strengths">
                    <h2>Strengths</h2>
                    {feedback.strengths.length > 0 ? (
                      <ul className="feedback-list feedback-list-strength">
                        {feedback.strengths.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="feedback-empty">No strengths recorded.</p>
                    )}
                  </section>

                  <section className="feedback-card mono-card" id="improvements">
                    <h2>Areas for improvement</h2>
                    {feedback.weaknesses.length > 0 ? (
                      <ul className="feedback-list feedback-list-weakness">
                        {feedback.weaknesses.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="feedback-empty">No weaknesses recorded.</p>
                    )}
                  </section>
                </div>

                {/* 6. Question-by-Question Analysis */}
                <section className="feedback-card mono-card" id="question-analysis">
                  <h2>Question-by-question analysis</h2>
                  <ol className="qa-list">
                    {feedback.question_analysis.map((qa, i) => (
                      <li key={i} className="qa-item">
                        <div className="qa-item-head">
                          <span className="qa-item-number">Q{i + 1}</span>
                          <span className={`qa-item-score tier-${scoreTier(qa.score)}`}>
                            {qa.score}/100
                          </span>
                        </div>
                        <p className="qa-question">{qa.question}</p>
                        <p className="qa-answer">
                          <span className="qa-answer-label">Candidate&apos;s answer:</span>{' '}
                          {qa.answer}
                        </p>
                        <div className="qa-notes">
                          <div className="qa-note qa-note-good">
                            <span className="qa-note-label">What you did well</span>
                            <p>{qa.did_well || '—'}</p>
                          </div>
                          <div className="qa-note qa-note-bad">
                            <span className="qa-note-label">What could improve</span>
                            <p>{qa.improve || '—'}</p>
                          </div>
                          <div className="qa-note qa-note-ideal">
                            <span className="qa-note-label">Ideal answer / key points</span>
                            <p>{qa.ideal_answer || '—'}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>

                {/* 7. Communication Analytics */}
                {comms && (
                  <section className="feedback-card mono-card" id="communication">
                    <h2>Communication analytics</h2>
                    <div className="comms-grid">
                      <div className="comms-stat">
                        <span className="comms-stat-value">
                          {comms.avg_response_time_seconds}s
                        </span>
                        <span className="comms-stat-label">Avg. response time</span>
                      </div>
                      <div className="comms-stat">
                        <span className="comms-stat-value">{comms.speaking_pace_wpm}</span>
                        <span className="comms-stat-label">Words per minute</span>
                      </div>
                      <div className="comms-stat">
                        <span className="comms-stat-value">
                          {comms.filler_word_count}{' '}
                          <small>({comms.filler_word_rate}%)</small>
                        </span>
                        <span className="comms-stat-label">Filler word usage</span>
                      </div>
                      <div className="comms-stat">
                        <span className="comms-stat-value">{comms.conciseness_label}</span>
                        <span className="comms-stat-label">
                          Answer conciseness ({comms.avg_words_per_answer} words avg.)
                        </span>
                      </div>
                      <div className="comms-stat">
                        <span className="comms-stat-value">{comms.clarity_label}</span>
                        <span className="comms-stat-label">
                          Speech clarity ({comms.clarity_score}/100)
                        </span>
                      </div>
                    </div>
                  </section>
                )}

                {/* 8. Recommended Learning Topics */}
                <section className="feedback-card mono-card" id="learning-topics" ref={learningRef}>
                  <h2>Recommended learning topics</h2>
                  {feedback.learning_topics.length > 0 ? (
                    <ul className="topic-chip-list">
                      {feedback.learning_topics.map((topic, i) => (
                        <li key={i} className="mono-chip topic-chip">
                          {topic}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="feedback-empty">No specific topics recorded.</p>
                  )}
                </section>

                {/* 9. Final Recommendation */}
                <section className="feedback-card mono-card feedback-recommendation-card" id="recommendation">
                  <h2>Final recommendation</h2>
                  <div className="recommendation-grid">
                    <div className="recommendation-item">
                      <span className="recommendation-label">Overall readiness</span>
                      <span className="recommendation-value">{feedback.readiness_level}</span>
                    </div>
                    <div className="recommendation-item">
                      <span className="recommendation-label">Strongest skill</span>
                      <span className="recommendation-value">{feedback.strongest_skill}</span>
                    </div>
                    <div className="recommendation-item">
                      <span className="recommendation-label">Biggest improvement area</span>
                      <span className="recommendation-value">
                        {feedback.biggest_improvement_area}
                      </span>
                    </div>
                  </div>
                  <p className="feedback-final-text">{feedback.final_feedback}</p>
                </section>
              </>
            ) : (
              <section className="feedback-card mono-card">
                <p className="feedback-empty">
                  {interview.status === 'completed'
                    ? "Feedback couldn't be generated for this interview."
                    : 'This interview ended before feedback could be generated.'}
                </p>
              </section>
            )}

            <section className="feedback-card mono-card feedback-no-print" ref={transcriptRef}>
              <button
                type="button"
                className="mono-pill mono-pill-dark feedback-transcript-toggle"
                onClick={() => setShowTranscript((v) => !v)}
              >
                {showTranscript ? 'Hide transcript' : 'View full transcript'}
              </button>

              {showTranscript && (
                <ol className="feedback-transcript">
                  {interview.messages.map((m, i) => (
                    <li key={i} className={`feedback-transcript-line role-${m.role}`}>
                      <span className="feedback-transcript-speaker">
                        {m.role === 'assistant' ? 'Interviewer' : 'You'}
                      </span>
                      <span>{m.content}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* 10. Actions */}
            <div className="feedback-actions feedback-no-print">
              <button
                type="button"
                className="mono-pill mono-pill-light feedback-btn-primary"
                onClick={() => navigate(`/interview/${interview.role_id}`)}
              >
                Retake interview
              </button>
              <button
                type="button"
                className="mono-pill mono-pill-dark feedback-btn-ghost"
                onClick={() => window.print()}
              >
                Download report (PDF)
              </button>
              <button
                type="button"
                className="mono-pill mono-pill-dark feedback-btn-ghost"
                onClick={() => scrollTo(transcriptRef, true)}
              >
                View interview transcript
              </button>
              <button
                type="button"
                className="mono-pill mono-pill-dark feedback-btn-ghost"
                onClick={() => scrollTo(learningRef, false)}
              >
                Practise weak areas
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
