import { useCallback, useEffect, useRef, useState } from 'react'
import { loadFaceTracker, trackFace } from './faceTracker.js'

const MISSING_AFTER_MS = 3000 // FR-10

// Tracks the face in a video element while `enabled` is true.
// status: loading | ready | failed. faceMissing: no face for more than 3 seconds.
// subscribe(listener) passes on every measured frame (null = no face) and returns an unsubscribe function.
export function useFaceTracking(videoRef, enabled) {
  const [status, setStatus] = useState('loading')
  const [faceMissing, setFaceMissing] = useState(false)
  const listenersRef = useRef(new Set())

  useEffect(() => {
    if (!enabled) return undefined
    let stop = null
    let cancelled = false
    let lastSeen = 0

    function onFace(face) {
      setStatus('ready') // only now, because the first frame is slow while the model warms up
      const now = performance.now()
      lastSeen ||= now
      if (face) lastSeen = now
      setFaceMissing(now - lastSeen > MISSING_AFTER_MS)
      listenersRef.current.forEach((listener) => listener(face))
    }

    loadFaceTracker()
      .then((landmarker) => {
        if (cancelled) return
        stop = trackFace(landmarker, videoRef.current, onFace, () => setStatus('failed'))
      })
      .catch(() => {
        if (!cancelled) setStatus('failed')
      })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [enabled, videoRef])

  const subscribe = useCallback((listener) => {
    const listeners = listenersRef.current
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, [])

  return { status, faceMissing: enabled && status === 'ready' && faceMissing, subscribe }
}
