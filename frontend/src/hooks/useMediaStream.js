import { useCallback, useEffect, useRef, useState } from 'react'

export function useMediaStream() {
  const streamRef = useRef(null)
  const [retryCount, setRetryCount] = useState(0)
  const [stream, setStream] = useState(null)
  const [status, setStatus] = useState('requesting')
  const [error, setError] = useState(null)
  const [isMicOn, setIsMicOn] = useState(true)
  const [isCameraOn, setIsCameraOn] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function setup() {
      setStatus('requesting')
      setError(null)

      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        })
        if (cancelled) {
          newStream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = newStream
        setStream(newStream)
        setIsMicOn(true)
        setIsCameraOn(true)
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera and microphone access was denied.'
            : 'Could not access your camera or microphone.'
        )
        setStatus('error')
      }
    }

    setup()

    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [retryCount])

  const toggleMic = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0]
    if (!track) return
    track.enabled = !track.enabled
    setIsMicOn(track.enabled)
  }, [])

  const toggleCamera = useCallback(() => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    track.enabled = !track.enabled
    setIsCameraOn(track.enabled)
  }, [])

  const retry = useCallback(() => {
    setRetryCount((count) => count + 1)
  }, [])

  return {
    stream,
    status,
    error,
    isMicOn,
    isCameraOn,
    toggleMic,
    toggleCamera,
    retry,
  }
}
