import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { primaryButton } from '../components/styles.js'
import { CameraPicture, ChargePicture, LightPicture, QuietPicture } from '../components/TipPictures.jsx'

const KEY = 'prepbot-skip-tips'

const TIPS = [
  { Picture: QuietPicture, title: 'Find a quiet room', text: 'Other voices and noise make the text and the numbers less accurate.' },
  { Picture: LightPicture, title: 'Put light on your face', text: 'Sit facing a window or lamp, not with it behind you.' },
  { Picture: CameraPicture, title: 'Raise your camera to eye level', text: 'A few books under the laptop are enough. Try to look at it while you speak.' },
  { Picture: ChargePicture, title: 'Plug in your laptop', text: 'Many laptops slow down on battery.' },
]

function shouldSkip() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false // storage is blocked, so show the tips
  }
}

// Tips before a session, with "don't show again" (FR-34).
export default function Tips() {
  const navigate = useNavigate()
  const [skip] = useState(shouldSkip)
  const [dontShow, setDontShow] = useState(false)

  if (skip) return <Navigate to="/setup" replace />

  function handleSubmit(event) {
    event.preventDefault()
    if (dontShow) {
      try {
        localStorage.setItem(KEY, '1')
      } catch {
        // Storage is blocked, so the tips will show again next time.
      }
    }
    navigate('/setup')
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Before you start</h1>
      <p className="mt-3 text-lg text-mist">Four quick things that make your results more accurate.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TIPS.map(({ Picture, title, text }) => (
          <li key={title} className="overflow-hidden rounded-3xl bg-panel">
            <Picture />
            <div className="p-6">
              <h2 className="text-xl font-semibold leading-snug">{title}</h2>
              <p className="mt-2 leading-relaxed text-mist">{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
        <button type="submit" className={primaryButton}>
          Continue to setup
        </button>
        <label className="flex cursor-pointer items-center gap-3 text-mist">
          <input
            type="checkbox"
            checked={dontShow}
            onChange={(event) => setDontShow(event.target.checked)}
            className="h-4 w-4 accent-glow"
          />
          Do not show this again
        </label>
      </div>
    </form>
  )
}
