import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getHealth } from '../api/client.js'
import { hasConsent } from '../consent.js'
import { loadFaceTracker } from '../vision/faceTracker.js'

const MAX_SPLASH_MS = 3000

// Splash screen (FR-28, FR-29, FR-36).
// Wakes the backend and loads the face tracker, then moves on when both finish or after 3 seconds.
// The face tracker loads here only after consent, because MediaPipe sends usage data to Google.
export default function Splash() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('Starting up…')

  useEffect(() => {
    let done = false
    const finish = () => {
      if (!done) {
        done = true
        navigate('/home', { replace: true })
      }
    }

    const cap = setTimeout(() => {
      // The backend may still be waking up on free hosting; the app continues without it.
      setStatus('Server waking up, this can take up to a minute')
      setTimeout(finish, 1200)
    }, MAX_SPLASH_MS)

    // A face tracker that fails to load is not a reason to wait: the Session page tries again.
    const tracker = hasConsent() ? loadFaceTracker().catch(() => {}) : null
    Promise.all([getHealth(MAX_SPLASH_MS), tracker])
      .then(() => {
        clearTimeout(cap)
        finish()
      })
      .catch(() => {
        // Timed out or offline: the cap timer shows the message and moves on.
      })

    return () => {
      done = true
      clearTimeout(cap)
    }
  }, [navigate])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-room font-display">
      <img src="/favicon.svg" alt="" className="h-20 w-20" />
      <div className="text-4xl font-bold text-cream motion-safe:animate-pulse">PrepBot</div>
      <p className="text-sm text-mist" role="status">
        {status}
      </p>
    </div>
  )
}
