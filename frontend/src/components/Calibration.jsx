import { useEffect, useRef, useState } from 'react'
import { makeCalibration, medianFeatures } from '../vision/gaze.js'

const SETTLE_MS = 700 // time for the eyes to move before frames count
const MEASURE_MS = 1800 // with SETTLE_MS, twice, this makes the 5 seconds of FR-06
const MIN_FRAMES = 8

const primaryButton = 'rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Learns how this user looks at the camera and at the screen (FR-06).
// Calls onDone with { camera, screen, features }, or null if the user continues without it.
// With `required`, there is no way to continue without it (used by the gaze recording page).
export default function Calibration({ status, subscribe, onDone, required = false }) {
  const [target, setTarget] = useState(null) // null | camera | screen
  const [error, setError] = useState('')
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  async function measure(name) {
    setTarget(name)
    await wait(SETTLE_MS)
    const faces = []
    const unsubscribe = subscribe((face) => face && faces.push(face))
    await wait(MEASURE_MS)
    unsubscribe()
    return faces
  }

  async function run() {
    setError('')
    const camera = await measure('camera')
    if (!mountedRef.current) return
    const screen = await measure('screen')
    if (!mountedRef.current) return
    setTarget(null)
    if (camera.length < MIN_FRAMES || screen.length < MIN_FRAMES) {
      setError('Your face was not seen clearly. Put more light on it, sit in the middle of the picture and try again.')
      return
    }
    const calibration = makeCalibration(
      camera.map((face) => face.gaze),
      screen.map((face) => face.gaze),
    )
    if (calibration) onDone({ ...calibration, features: { camera: medianFeatures(camera), screen: medianFeatures(screen) } })
    else setError('Looking at the camera and at the dot seemed the same. Move your eyes to each one and try again.')
  }

  if (target) {
    return (
      <div className="fixed inset-0 z-50 bg-white">
        <p
          role="status"
          className={`absolute inset-x-0 px-4 text-center text-2xl font-semibold text-slate-900 ${
            target === 'camera' ? 'top-6' : 'top-[calc(50%+2.5rem)]'
          }`}
        >
          {target === 'camera' ? 'Look at your camera' : 'Look at the dot'}
        </p>
        {target === 'screen' && (
          <span
            className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600"
            aria-hidden
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-slate-900">Set up eye contact</h1>
      {status === 'failed' ? (
        <p role="alert" className="text-sm text-red-700">
          {required
            ? 'Face tracking could not start on this browser, so nothing can be recorded here.'
            : 'Face tracking could not start on this browser. You can continue, but eye contact and head movement will not be measured.'}
        </p>
      ) : (
        <p className="max-w-prose text-slate-600">
          This takes 5 seconds. Sit as you will during the interview. First look at your camera, then at a dot in the
          middle of the screen.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {status !== 'failed' && (
          <button
            type="button"
            onClick={run}
            disabled={status !== 'ready'}
            className={`${primaryButton} disabled:opacity-50`}
          >
            {status === 'ready' ? (error ? 'Try again' : 'Start') : 'Loading face tracking…'}
          </button>
        )}
        {!required && (
          <button type="button" onClick={() => onDone(null)} className={secondaryButton}>
            Continue without eye contact
          </button>
        )}
      </div>
    </div>
  )
}
