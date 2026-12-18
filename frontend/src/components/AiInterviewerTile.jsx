import InterviewOrb from './InterviewOrb.jsx'

const STATUS_LABEL = {
  thinking: 'Thinking…',
  speaking: 'Speaking…',
  listening: 'Listening…',
}

export default function AiInterviewerTile({ roleTitle, status }) {
  return (
    <div className={`ai-tile ai-tile-${status}`}>
      <div className="ai-tile-orb-wrap">
        <span className="ai-orb-ring ai-orb-ring-1" aria-hidden="true" />
        <span className="ai-orb-ring ai-orb-ring-2" aria-hidden="true" />
        <span className="ai-orb">
          <InterviewOrb status={status} />
        </span>
      </div>

      <div className="ai-tile-waveform" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>

      <div className="ai-tile-label">
        <span className="ai-tile-name">AI Interviewer</span>
        {roleTitle && <span className="ai-tile-role">{roleTitle}</span>}
      </div>

      <span className={`ai-tile-status ai-tile-status-${status}`}>
        <span className="ai-tile-status-dot" aria-hidden="true" />
        {STATUS_LABEL[status]}
      </span>
    </div>
  )
}
