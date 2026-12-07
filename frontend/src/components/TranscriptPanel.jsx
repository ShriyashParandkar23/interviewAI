import { useEffect, useRef } from 'react'
import { getInitials } from './VideoTile.jsx'

export default function TranscriptPanel({
  lines,
  interim,
  isSupported,
  isLive,
  isAiTyping,
}) {
  const listRef = useRef(null)

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [lines, interim])

  function renderBubble(line, key, { isInterim = false, isPending = false } = {}) {
    const isAi = line.role === 'ai'
    return (
      <div
        key={key}
        className={`transcript-bubble transcript-bubble-${line.role} ${
          isInterim ? 'transcript-bubble-interim' : ''
        }`}
      >
        <span className="transcript-avatar" aria-hidden="true">
          {isAi ? 'AI' : getInitials(line.name)}
        </span>
        <div className="transcript-bubble-body">
          <span className="transcript-speaker">{line.name}</span>
          {isPending ? (
            <span className="transcript-typing" aria-label="AI is typing">
              <span />
              <span />
              <span />
            </span>
          ) : (
            <p className="transcript-text">{line.text}</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <aside className="transcript-panel">
      <div className="transcript-header">
        <h2>Live Transcript</h2>
        {isSupported && (
          <span
            className={`transcript-status-dot ${isLive ? 'is-live' : ''}`}
            aria-hidden="true"
          />
        )}
      </div>

      {!isSupported && (
        <p className="transcript-unsupported">
          Live transcript isn&apos;t supported in this browser. Try Chrome or
          Edge.
        </p>
      )}

      <div className="transcript-list" ref={listRef}>
        {isSupported && lines.length === 0 && !interim && (
          <p className="transcript-empty">
            Start speaking and your words will appear here.
          </p>
        )}

        {lines.map((line, i) => {
          const isLast = i === lines.length - 1
          const isPendingAiLine =
            isLast && line.role === 'ai' && !line.text && isAiTyping
          return renderBubble(line, i, { isPending: isPendingAiLine })
        })}

        {interim && renderBubble(interim, 'interim', { isInterim: true })}
      </div>
    </aside>
  )
}
