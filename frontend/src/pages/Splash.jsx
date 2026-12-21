import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getHealth } from '../api/client.js'

const MAX_SPLASH_MS = 3000

// Splash screen (FR-28, FR-29, FR-36).
// Wakes the backend with /api/health and moves on after it answers or after 3 seconds.
// TODO (B): also preload the MediaPipe Face Landmarker here (FR-28).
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

    getHealth(MAX_SPLASH_MS)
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
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white">
      <img src="/favicon.svg" alt="" className="h-20 w-20" />
      <div className="text-4xl font-bold text-indigo-600 motion-safe:animate-pulse">PrepBot</div>
      <p className="text-sm text-slate-500" role="status">
        {status}
      </p>
    </div>
  )
}
