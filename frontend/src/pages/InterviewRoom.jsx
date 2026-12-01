import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { fetchRole } from '../api/roles.js'
import { streamInterviewResponse } from '../api/interview.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { useMediaStream } from '../hooks/useMediaStream.js'
import { useSpeechTranscript } from '../hooks/useSpeechTranscript.js'
import { useTextToSpeech } from '../hooks/useTextToSpeech.js'
import VideoTile from '../components/VideoTile.jsx'
import ControlBar from '../components/ControlBar.jsx'
import TranscriptPanel from '../components/TranscriptPanel.jsx'
import './InterviewRoom.css'

function formatElapsed(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0')
  const seconds = (totalSeconds % 60).toString().padStart(2, '0')
  return `${minutes}:${seconds}`
}

export default function InterviewRoom() {
  const { roleId } = useParams()
  const navigate = useNavigate()
  const { user, token } = useAuth()

  const [role, setRole] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [transcript, setTranscript] = useState([])
  const [aiTyping, setAiTyping] = useState(false)

  const historyRef = useRef([])
  const processedLineCountRef = useRef(0)
  const aiBusyRef = useRef(false)
  const hasStartedRef = useRef(false)

  const {
    stream,
    status: mediaStatus,
    error: mediaError,
    isMicOn,
    isCameraOn,
    toggleMic,
    toggleCamera,
    retry,
  } = useMediaStream()

  const { isSpeaking: aiSpeaking, speak, cancel: cancelSpeech } = useTextToSpeech()

  const { isSupported: transcriptSupported, lines, interim } =
    useSpeechTranscript(
      mediaStatus === 'ready' && isMicOn && !aiSpeaking,
      user?.name ?? 'You',
      requestAiReply
    )

  useEffect(() => {
    let cancelled = false
    fetchRole(roleId).then((data) => {
      if (!cancelled) setRole(data)
    })
    return () => {
      cancelled = true
    }
  }, [roleId])

  useEffect(() => {
    if (mediaStatus !== 'ready') return
    const interval = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(interval)
  }, [mediaStatus])

  async function requestAiReply(userMessage) {
    if (!token || aiBusyRef.current) return
    aiBusyRef.current = true
    setAiTyping(true)

    let fullText = ''
    setTranscript((prev) => [...prev, { role: 'ai', name: 'AI', text: '' }])

    function setAiLine(text) {
      setTranscript((prev) => {
        const next = [...prev]
        next[next.length - 1] = { role: 'ai', name: 'AI', text }
        return next
      })
    }

    try {
      // Fetch the full reply silently (no partial text shown yet) so we can
      // reveal it in sync with the voice instead of racing ahead of it.
      await streamInterviewResponse({
        roleId,
        history: historyRef.current,
        message: userMessage,
        token,
        onChunk: (chunk) => {
          fullText += chunk
        },
      })

      historyRef.current = [
        ...historyRef.current,
        { role: 'user', content: userMessage },
        { role: 'assistant', content: fullText },
      ]

      setAiTyping(false)
      await new Promise((resolve) => {
        speak(fullText, {
          onBoundary: (charIndex) => setAiLine(fullText.slice(0, charIndex)),
          onEnd: () => {
            setAiLine(fullText)
            resolve()
          },
        })
      })
    } catch (err) {
      setAiLine(`Sorry, something went wrong: ${err.message}`)
    } finally {
      setAiTyping(false)
      aiBusyRef.current = false
    }
  }

  // Kick off the interview with an AI greeting once camera/mic are ready.
  useEffect(() => {
    if (hasStartedRef.current) return
    if (mediaStatus !== 'ready' || !role || !token) return
    hasStartedRef.current = true
    requestAiReply(
      'Please greet the candidate briefly and ask your first interview question.'
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaStatus, role, token])

  // Mirror each newly finalized line of candidate speech into the visible
  // transcript immediately. Sending it to the AI is handled separately by
  // useSpeechTranscript's silence debounce (onUtteranceComplete below), so
  // the candidate can pause mid-thought without triggering a reply early.
  useEffect(() => {
    if (lines.length <= processedLineCountRef.current) return
    const newLines = lines.slice(processedLineCountRef.current)
    processedLineCountRef.current = lines.length
    setTranscript((prev) => [...prev, ...newLines])
  }, [lines])

  function handleEnd() {
    cancelSpeech()
    navigate('/landing')
  }

  return (
    <div className="interview-room">
      <header className="room-topbar">
        <Link to="/landing" className="room-back">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M15.5 4.5 7 12l8.5 7.5 1.06-1.2L9.56 12l6.99-6.3Z"
            />
          </svg>
          Leave
        </Link>

        <span className="room-title">
          {role ? `${role.title} Interview` : 'Interview'}
        </span>

        {mediaStatus === 'ready' && (
          <span className="room-timer">
            <span className="room-live-dot" aria-hidden="true" />
            {formatElapsed(elapsed)}
          </span>
        )}
      </header>

      <div className="room-body">
        <main className="room-stage">
          {mediaStatus === 'requesting' && (
            <p className="room-status">Setting up your camera…</p>
          )}

          {mediaStatus === 'error' && (
            <div className="room-status room-status-error">
              <p>{mediaError}</p>
              <p>Please allow camera and microphone access to continue.</p>
              <button type="button" className="room-retry-btn" onClick={retry}>
                Try again
              </button>
            </div>
          )}

          {mediaStatus === 'ready' && (
            <>
              <VideoTile
                stream={stream}
                isCameraOn={isCameraOn}
                isMicOn={isMicOn}
                name={user?.name}
              />
              <ControlBar
                isMicOn={isMicOn}
                isCameraOn={isCameraOn}
                onToggleMic={toggleMic}
                onToggleCamera={toggleCamera}
                onEnd={handleEnd}
              />
            </>
          )}
        </main>

        <TranscriptPanel
          lines={transcript}
          interim={interim}
          isSupported={transcriptSupported}
          isLive={mediaStatus === 'ready' && isMicOn}
          isAiTyping={aiTyping}
        />
      </div>
    </div>
  )
}
