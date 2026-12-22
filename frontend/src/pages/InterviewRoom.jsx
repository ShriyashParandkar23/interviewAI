import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { fetchRole } from '../api/roles.js'
import {
  endInterview,
  startInterview,
  streamInterviewResponse,
} from '../api/interview.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { useMediaStream } from '../hooks/useMediaStream.js'
import { useSpeechTranscript } from '../hooks/useSpeechTranscript.js'
import { useTextToSpeech } from '../hooks/useTextToSpeech.js'
import VideoTile from '../components/VideoTile.jsx'
import AiInterviewerTile from '../components/AiInterviewerTile.jsx'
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

// Mirrors the backend's MAX_DURATION_MINUTES safety cap, purely for the
// on-screen timer/progress bar — the server is the source of truth for when
// the interview actually wraps up.
const MAX_DURATION_SECONDS = 10 * 60

const CONTROL_DELIM = '\n@@INTERVIEW_CTRL@@\n'
const CUSTOM_ROLE_PREFIX = 'custom:'

function parseCustomRoleTitle(roleId) {
  if (!roleId.startsWith(CUSTOM_ROLE_PREFIX)) return null
  try {
    return decodeURIComponent(roleId.slice(CUSTOM_ROLE_PREFIX.length))
  } catch {
    return roleId.slice(CUSTOM_ROLE_PREFIX.length)
  }
}

function splitControl(fullText) {
  const idx = fullText.lastIndexOf(CONTROL_DELIM)
  if (idx === -1) return [fullText, null]
  const textPart = fullText.slice(0, idx)
  const jsonPart = fullText.slice(idx + CONTROL_DELIM.length)
  try {
    return [textPart, JSON.parse(jsonPart)]
  } catch {
    return [textPart, null]
  }
}

export default function InterviewRoom() {
  const { roleId } = useParams()
  const navigate = useNavigate()
  const { user, token } = useAuth()

  const [role, setRole] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [transcript, setTranscript] = useState([])
  const [aiTyping, setAiTyping] = useState(false)
  const [interviewId, setInterviewId] = useState(null)
  const [isInterviewOver, setIsInterviewOver] = useState(false)

  const historyRef = useRef([])
  const processedLineCountRef = useRef(0)
  const aiBusyRef = useRef(false)
  const hasStartedRef = useRef(false)
  // Set once the candidate hangs up (or the interview completes). Every
  // async step checks it so a reply still in flight can't speak, update the
  // transcript or navigate after the call is over.
  const leftRef = useRef(false)
  const abortRef = useRef(null)
  // Latest values for the unmount/pagehide handlers, which outlive renders.
  const interviewIdRef = useRef(null)
  const tokenRef = useRef(token)
  tokenRef.current = token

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
      mediaStatus === 'ready' && isMicOn && !aiSpeaking && !isInterviewOver,
      user?.name ?? 'You',
      requestAiReply
    )

  useEffect(() => {
    const customTitle = parseCustomRoleTitle(roleId)
    if (customTitle) {
      setRole({ id: roleId, title: customTitle, skills: [] })
      return
    }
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

  async function requestAiReply(userMessage, { isIntro = false, interviewIdOverride } = {}) {
    const activeInterviewId = interviewIdOverride ?? interviewId
    if (leftRef.current || !token || !activeInterviewId || aiBusyRef.current) return
    aiBusyRef.current = true
    setAiTyping(true)
    const controller = new AbortController()
    abortRef.current = controller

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
        interviewId: activeInterviewId,
        isIntro,
        history: historyRef.current,
        message: userMessage,
        token,
        signal: controller.signal,
        onChunk: (chunk) => {
          fullText += chunk
        },
      })
      if (leftRef.current) return

      const [replyText, control] = splitControl(fullText)

      historyRef.current = [
        ...historyRef.current,
        { role: 'user', content: userMessage },
        { role: 'assistant', content: replyText },
      ]

      setAiTyping(false)
      await new Promise((resolve) => {
        speak(replyText, {
          onBoundary: (charIndex) => setAiLine(replyText.slice(0, charIndex)),
          onEnd: () => {
            setAiLine(replyText)
            resolve()
          },
        })
      })

      if (control?.complete && !leftRef.current) {
        leftRef.current = true
        setIsInterviewOver(true)
        navigate(`/interview/${activeInterviewId}/feedback`)
      }
    } catch (err) {
      if (leftRef.current || err.name === 'AbortError') return
      setAiLine(`Sorry, something went wrong: ${err.message}`)
    } finally {
      setAiTyping(false)
      aiBusyRef.current = false
    }
  }

  // Create the interview record, then kick off the AI greeting once
  // camera/mic are ready.
  useEffect(() => {
    if (hasStartedRef.current) return
    if (mediaStatus !== 'ready' || !role || !token) return
    hasStartedRef.current = true
    ;(async () => {
      try {
        const { interview_id } = await startInterview(role.id, token)
        interviewIdRef.current = interview_id
        if (leftRef.current) {
          // Hung up while the interview was still being created.
          endInterview(interview_id, token, { keepalive: true }).catch(() => {})
          return
        }
        setInterviewId(interview_id)
        requestAiReply(
          'Please greet the candidate briefly and ask your first interview question.',
          { isIntro: true, interviewIdOverride: interview_id }
        )
      } catch (err) {
        setTranscript((prev) => [
          ...prev,
          {
            role: 'ai',
            name: 'AI',
            text: `Sorry, couldn't start the interview: ${err.message}`,
          },
        ])
      }
    })()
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

  const remainingSeconds = Math.max(0, MAX_DURATION_SECONDS - elapsed)
  const timerLevel =
    remainingSeconds <= 30 ? 'danger' : remainingSeconds <= 120 ? 'warn' : 'normal'
  const aiStatus = aiTyping ? 'thinking' : aiSpeaking ? 'speaking' : 'listening'

  // Stop everything the call is doing and end the interview on the server,
  // which scores the answers given so far. Safe to call more than once.
  function leaveCall() {
    if (leftRef.current) return
    leftRef.current = true
    abortRef.current?.abort()
    window.speechSynthesis?.cancel()
    const id = interviewIdRef.current
    if (id && tokenRef.current) {
      endInterview(id, tokenRef.current, { keepalive: true }).catch(() => {})
    }
  }

  function handleEnd() {
    const id = interviewIdRef.current
    const wasOver = leftRef.current
    leaveCall()
    cancelSpeech()
    setIsInterviewOver(true)
    // Always land on the results page once an interview exists; it shows
    // "generating feedback" until the server has scored it.
    if (id) navigate(`/interview/${id}/feedback`)
    else if (!wasOver) navigate('/landing')
  }

  // Leaving the room any other way (browser back, closing the tab) also
  // ends the interview, so it never stays "in progress" in the background.
  // The unmount check is deferred a tick: React StrictMode (dev) unmounts and
  // immediately remounts every component once, which must not end the call.
  const mountedRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    window.addEventListener('pagehide', leaveCall)
    return () => {
      mountedRef.current = false
      window.removeEventListener('pagehide', leaveCall)
      setTimeout(() => {
        if (!mountedRef.current) leaveCall()
      }, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="interview-room">
      {mediaStatus === 'ready' && (
        <div className="room-progress" aria-hidden="true">
          <div
            className="room-progress-fill"
            style={{ width: `${Math.min(100, (elapsed / MAX_DURATION_SECONDS) * 100)}%` }}
          />
        </div>
      )}

      <header className="room-topbar">
        <button type="button" className="room-back" onClick={handleEnd}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M15.5 4.5 7 12l8.5 7.5 1.06-1.2L9.56 12l6.99-6.3Z"
            />
          </svg>
          Leave
        </button>

        <span className="room-title">
          {role ? `${role.title} Interview` : 'Interview'}
        </span>

        {mediaStatus === 'ready' && (
          <span className={`room-timer room-timer-${timerLevel}`}>
            <span className="room-live-dot" aria-hidden="true" />
            {formatElapsed(elapsed)}
            <span className="room-timer-max"> / 10:00</span>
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
              <div className="meeting-grid">
                <AiInterviewerTile roleTitle={role?.title} status={aiStatus} />
                <div className="pip-tile">
                  <VideoTile
                    stream={stream}
                    isCameraOn={isCameraOn}
                    isMicOn={isMicOn}
                    name={user?.name}
                  />
                </div>
              </div>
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
