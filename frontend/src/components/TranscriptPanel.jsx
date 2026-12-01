import { useEffect, useRef } from 'react'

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

          return (
            <p
              key={i}
              className={`transcript-line transcript-line-${line.role}`}
            >
              <span className="transcript-speaker">{line.name}:</span>{' '}
              {isPendingAiLine ? (
                <span className="transcript-typing" aria-label="AI is typing">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                line.text
              )}
            </p>
          )
        })}

        {interim && (
          <p
            className={`transcript-line transcript-interim transcript-line-${interim.role}`}
          >
            <span className="transcript-speaker">{interim.name}:</span>{' '}
            {interim.text}
          </p>
        )}
      </div>
    </aside>
  )
}
