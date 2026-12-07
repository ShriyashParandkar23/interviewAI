import { useEffect, useRef } from 'react'

export function getInitials(name) {
  if (!name) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export default function VideoTile({ stream, isCameraOn, isMicOn, name }) {
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream ?? null
    }
  }, [stream])

  return (
    <div className="video-tile">
      <video ref={videoRef} autoPlay playsInline muted className="video-el" />

      {!isCameraOn && (
        <div className="video-placeholder">
          <span className="video-avatar">{getInitials(name)}</span>
        </div>
      )}

      <div className="video-tile-label">
        <span>{name || 'You'}</span>
        {!isMicOn && (
          <svg
            className="muted-icon"
            viewBox="0 0 24 24"
            aria-label="Microphone muted"
          >
            <path
              fill="currentColor"
              d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zM14.98 11.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3-1.08 0-2.02.57-2.56 1.41l5.54 5.76zM4.27 3 3 4.27l6 6V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.3.52-2.76 0-5.3-2.1-5.7-4.9H5c.37 2.62 2.45 4.78 5 5.29V21h2v-3.08a8.6 8.6 0 0 0 2.33-.81L19.73 21l1.41-1.41L4.27 3z"
            />
          </svg>
        )}
      </div>
    </div>
  )
}
