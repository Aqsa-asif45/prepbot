import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { CameraIcon, ChargerIcon, LightingIcon, QuietRoomIcon } from '../components/icons.js'

const KEY = 'prepbot-skip-tips'

const TIPS = [
  { Icon: QuietRoomIcon, title: 'Find a quiet room', text: 'Other voices and noise make the text and the numbers less accurate.' },
  { Icon: LightingIcon, title: 'Put light on your face', text: 'Sit facing a window or lamp, not with it behind you.' },
  { Icon: CameraIcon, title: 'Raise your camera to eye level', text: 'A few books under the laptop are enough. Try to look at it while you speak.' },
  { Icon: ChargerIcon, title: 'Plug in your laptop', text: 'Many laptops slow down on battery.' },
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
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold text-slate-900">Before you start</h1>
      <ul className="space-y-5">
        {TIPS.map(({ Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
            <div>
              <h2 className="font-medium text-slate-900">{title}</h2>
              <p className="text-slate-600">{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={dontShow}
          onChange={(event) => setDontShow(event.target.checked)}
          className="h-4 w-4 accent-indigo-600"
        />
        Do not show this again
      </label>
      <button
        type="submit"
        className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
      >
        Continue to setup
      </button>
    </form>
  )
}
