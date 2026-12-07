function SparkleIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className="ai-tile-icon"
    >
      <path
        fill="currentColor"
        d="M12 2.5c.3 0 .57.2.65.5l1.2 4.16a4.5 4.5 0 0 0 3.06 3.06l4.16 1.2c.3.08.5.35.5.65s-.2.57-.5.65l-4.16 1.2a4.5 4.5 0 0 0-3.06 3.06l-1.2 4.16a.68.68 0 0 1-1.3 0l-1.2-4.16a4.5 4.5 0 0 0-3.06-3.06l-4.16-1.2a.68.68 0 0 1 0-1.3l4.16-1.2a4.5 4.5 0 0 0 3.06-3.06l1.2-4.16c.08-.3.35-.5.65-.5Z"
      />
    </svg>
  )
}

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
          <SparkleIcon />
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
