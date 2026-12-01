import { useCallback, useEffect, useState } from 'react'

function getSynth() {
  return typeof window !== 'undefined' ? window.speechSynthesis : null
}

export function useTextToSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isSupported] = useState(() => Boolean(getSynth()))

  // onBoundary(charIndex) fires as the engine reaches each spoken word, so
  // callers can reveal text in lockstep with the voice instead of guessing
  // timing. onEnd always fires exactly once, even if speech isn't supported.
  const speak = useCallback((text, { onBoundary, onEnd } = {}) => {
    const synth = getSynth()
    if (!synth || !text) {
      onEnd?.()
      return
    }

    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 1
    utterance.pitch = 1
    utterance.onstart = () => setIsSpeaking(true)
    utterance.onboundary = (event) => onBoundary?.(event.charIndex)
    utterance.onend = () => {
      setIsSpeaking(false)
      onEnd?.()
    }
    utterance.onerror = () => {
      setIsSpeaking(false)
      onEnd?.()
    }
    synth.speak(utterance)
  }, [])

  const cancel = useCallback(() => {
    getSynth()?.cancel()
    setIsSpeaking(false)
  }, [])

  useEffect(() => {
    return () => {
      getSynth()?.cancel()
    }
  }, [])

  return { isSupported, isSpeaking, speak, cancel }
}
