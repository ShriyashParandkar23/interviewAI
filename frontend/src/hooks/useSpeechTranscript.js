import { useEffect, useRef, useState } from 'react'

const SILENCE_MS = 3000

function getSpeechRecognitionCtor() {
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

export function useSpeechTranscript(isActive, speakerName = 'You', onUtteranceComplete) {
  const [isSupported] = useState(() => Boolean(getSpeechRecognitionCtor()))
  const [lines, setLines] = useState([])
  const [interim, setInterim] = useState(null)
  const recognitionRef = useRef(null)
  const speakerNameRef = useRef(speakerName)
  const onUtteranceCompleteRef = useRef(onUtteranceComplete)
  const pendingTextRef = useRef('')
  const silenceTimerRef = useRef(null)

  useEffect(() => {
    speakerNameRef.current = speakerName
  }, [speakerName])

  useEffect(() => {
    onUtteranceCompleteRef.current = onUtteranceComplete
  }, [onUtteranceComplete])

  useEffect(() => {
    if (!isSupported || !isActive) {
      return
    }

    function scheduleSilenceCheck() {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = setTimeout(() => {
        const text = pendingTextRef.current.trim()
        if (text) {
          pendingTextRef.current = ''
          onUtteranceCompleteRef.current?.(text)
        }
      }, SILENCE_MS)
    }

    const SpeechRecognitionCtor = getSpeechRecognitionCtor()
    const recognition = new SpeechRecognitionCtor()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      let interimText = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0].transcript
        if (result.isFinal) {
          const trimmed = text.trim()
          setLines((prev) => [
            ...prev,
            { role: 'user', name: speakerNameRef.current, text: trimmed },
          ])
          pendingTextRef.current = pendingTextRef.current
            ? `${pendingTextRef.current} ${trimmed}`
            : trimmed
        } else {
          interimText += text
        }
      }
      setInterim(
        interimText
          ? { role: 'user', name: speakerNameRef.current, text: interimText }
          : null
      )
      // Any speech activity — final or still-interim — resets the silence
      // clock. The candidate is only "done" once 3s pass with nothing new.
      scheduleSilenceCheck()
    }

    recognition.onend = () => {
      try {
        recognition.start()
      } catch {
        // already running or being torn down — ignore
      }
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      // ignore — effect cleanup will handle teardown
    }

    return () => {
      recognition.onend = null
      recognition.onresult = null
      recognition.stop()
      recognitionRef.current = null
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
      pendingTextRef.current = ''
      setInterim(null)
    }
  }, [isActive, isSupported])

  return { isSupported, lines, interim }
}
