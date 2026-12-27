import { useEffect, useRef, useState } from 'react'
import Calibration from '../components/Calibration.jsx'
import { useFaceTracking } from '../vision/useFaceTracking.js'
import {
  INSTRUCTIONS,
  PREPARE_SECONDS,
  RECORD_MS,
  SETTLE_MS,
  countLabels,
  fileName,
  isPersonCode,
  makeFrame,
  shuffle,
} from '../vision/recording.js'

const primaryButton =
  'rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50'
const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm'

const CORNERS = [
  ['8%', '8%'],
  ['92%', '8%'],
  ['92%', '92%'],
  ['8%', '92%'],
]

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function beep(audio) {
  const tone = audio.createOscillator()
  tone.frequency.value = 880
  tone.connect(audio.destination)
  tone.start()
  tone.stop(audio.currentTime + 0.3)
}

function download(recording) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(recording)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName(recording)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Records training data for the gaze model. Numbers only: no video or picture is kept, nothing is sent.
export default function CollectGaze() {
  const [phase, setPhase] = useState('form') // form | calibration | ready | recording | done
  const [form, setForm] = useState({ person: '', round: 1, glasses: 'no', lighting: 'normal', laptop: '' })
  const [calibration, setCalibration] = useState(null)
  const [hasCamera, setHasCamera] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState(null) // { instruction, number, count }; count is 0 while recording
  const [result, setResult] = useState(null) // { recording, noFace }
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const audioRef = useRef(null)
  const runRef = useRef(0) // changes when a round is stopped, so the old loop ends
  const unsubscribeRef = useRef(null)
  const face = useFaceTracking(videoRef, hasCamera)

  // Stop the recording and turn the camera off when the user leaves.
  useEffect(
    () => () => {
      runRef.current++
      unsubscribeRef.current?.()
      streamRef.current?.getTracks().forEach((track) => track.stop())
      audioRef.current?.close()
    },
    [],
  )

  const change = (name) => (event) => setForm({ ...form, [name]: event.target.value })

  async function openCamera(event) {
    event.preventDefault()
    setError('')
    if (!isPersonCode(form.person)) {
      setError('Use a person code like p01, not a name.')
      return
    }
    try {
      if (!streamRef.current) {
        streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
        videoRef.current.srcObject = streamRef.current
      }
      setHasCamera(true)
      setPhase('calibration') // a new calibration for every round
    } catch {
      setError('The camera could not start. Allow it in the browser and close other apps that use it.')
    }
  }

  async function record() {
    const run = ++runRef.current
    const stopped = () => run !== runRef.current
    audioRef.current ??= new AudioContext() // browsers allow sound only after a click
    document.documentElement.requestFullscreen?.().catch(() => {})
    setPhase('recording')

    const frames = []
    let noFace = 0
    let recordedMs = 0
    const roundStart = performance.now()
    const order = shuffle(INSTRUCTIONS)

    for (const [i, instruction] of order.entries()) {
      for (let count = PREPARE_SECONDS; count > 0; count--) {
        setStep({ instruction, number: i + 1, count })
        await wait(1000)
        if (stopped()) return
      }
      setStep({ instruction, number: i + 1, count: 0 })
      const start = performance.now()
      unsubscribeRef.current = face.subscribe((measured) => {
        const now = performance.now()
        if (now - start < SETTLE_MS) return
        if (measured) frames.push(makeFrame((now - roundStart) / 1000, instruction, measured))
        else noFace++
      })
      await wait(RECORD_MS)
      unsubscribeRef.current()
      if (stopped()) return
      recordedMs += RECORD_MS - SETTLE_MS
      beep(audioRef.current)
    }

    if (document.fullscreenElement) document.exitFullscreen()
    const recording = {
      person: form.person,
      round: Number(form.round),
      glasses: form.glasses === 'yes',
      lighting: form.lighting,
      laptop: form.laptop.trim(),
      fps: Math.round(((frames.length + noFace) / (recordedMs / 1000)) * 10) / 10,
      calibration,
      frames,
    }
    setResult({ recording, noFace })
    setPhase('done')
    download(recording)
  }

  function stopRound() {
    runRef.current++
    unsubscribeRef.current?.()
    if (document.fullscreenElement) document.exitFullscreen()
    setPhase('ready')
  }

  function nextRound() {
    setForm({ ...form, round: Math.min(9, Number(form.round) + 1) })
    setResult(null)
    setPhase('form')
  }

  return (
    <section className="max-w-2xl space-y-6">
      {phase !== 'calibration' && <h1 className="text-2xl font-semibold text-slate-900">Gaze recording</h1>}

      {phase === 'form' && (
        <form onSubmit={openCamera} className="space-y-4">
          <p className="text-sm text-slate-600">
            This saves only numbers about your head and eyes, in a file on this laptop. No video or picture is saved and
            nothing is sent.
          </p>
          <div className="grid gap-4 text-sm font-medium text-slate-700 sm:grid-cols-2">
            <label>
              Person code
              <input className={input} value={form.person} onChange={change('person')} placeholder="p01" required />
            </label>
            <label>
              Round (1 to 9)
              <input className={input} type="number" min="1" max="9" value={form.round} onChange={change('round')} required />
            </label>
            <label>
              Glasses
              <select className={input} value={form.glasses} onChange={change('glasses')}>
                <option value="no">no</option>
                <option value="yes">yes</option>
              </select>
            </label>
            <label>
              Lighting
              <select className={input} value={form.lighting} onChange={change('lighting')}>
                <option>bright</option>
                <option>normal</option>
                <option>dim</option>
              </select>
            </label>
            <label className="sm:col-span-2">
              Laptop
              <input className={input} value={form.laptop} onChange={change('laptop')} placeholder="Dell Latitude 5400" required />
            </label>
          </div>
          <button type="submit" className={primaryButton}>
            Turn on camera
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {phase === 'calibration' && (
        <Calibration
          required
          status={face.status}
          subscribe={face.subscribe}
          onDone={(value) => {
            setCalibration(value)
            setPhase('ready')
          }}
        />
      )}

      {phase === 'ready' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {INSTRUCTIONS.length} short steps, about 3 minutes. Turn the sound on. Read each step during the countdown,
            then do it until you hear the beep.
          </p>
          <button type="button" onClick={record} className={primaryButton}>
            Start recording
          </button>
        </div>
      )}

      {phase === 'done' && result && <Summary {...result} onNext={nextRound} />}

      {/* Always in the page, so face tracking keeps running behind the full-screen steps. */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Your camera preview"
        className={`w-full max-w-xs -scale-x-100 rounded-xl bg-slate-800 ${
          hasCamera && phase !== 'form' && phase !== 'done' ? '' : 'invisible h-0'
        }`}
      />

      {phase === 'recording' && step && <Step {...step} faceMissing={face.faceMissing} onStop={stopRound} />}
    </section>
  )
}

// One full-screen instruction, first with a countdown and then recording.
function Step({ instruction, number, count, faceMissing, onStop }) {
  const { show, text } = instruction
  const [corner, setCorner] = useState(0)
  const recording = count === 0

  useEffect(() => {
    if (show !== 'corners' || !recording) return undefined
    const timer = setInterval(() => setCorner((c) => Math.min(c + 1, CORNERS.length - 1)), RECORD_MS / CORNERS.length)
    return () => {
      clearInterval(timer)
      setCorner(0)
    }
  }, [show, recording])

  // While recording, the dot and the reading text are the only things to look at.
  const hideText = recording && (show === 'dot' || show === 'corners' || show === 'text')
  const [left, top] = show === 'corners' ? CORNERS[corner] : ['50%', '50%']

  return (
    <div className="fixed inset-0 z-50 !m-0 bg-white">
      {!hideText && (
        <p
          role="status"
          className={`absolute inset-x-0 px-4 text-center text-2xl font-semibold text-slate-900 ${
            show === 'top' ? 'top-6' : 'top-[calc(50%+2.5rem)]'
          }`}
        >
          {text}
          {!recording && <span className="mt-2 block text-indigo-600">Starts in {count}</span>}
        </p>
      )}
      {(show === 'dot' || show === 'corners') && (
        <span
          className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-600 transition-all duration-300"
          style={{ left, top }}
          aria-hidden
        />
      )}
      {show === 'text' && recording && (
        <p className="absolute left-1/2 top-1/2 w-full max-w-xl -translate-x-1/2 -translate-y-1/2 px-4 text-xl leading-relaxed">
          A good interview answer is clear and short. First say what the situation was. Then explain what you did and why
          you did it. Finish with the result, and one thing you learned from it. Speak at a calm speed and give one real
          example.
        </p>
      )}
      {faceMissing && (
        <p role="alert" className="absolute inset-x-0 bottom-16 text-center text-lg font-medium text-red-700">
          Your face is not visible
        </p>
      )}
      <p className="absolute bottom-4 left-4 text-sm text-slate-400">
        Step {number} of {INSTRUCTIONS.length}
      </p>
      <button type="button" onClick={onStop} className={`absolute bottom-4 right-4 ${secondaryButton}`}>
        Stop
      </button>
    </div>
  )
}

function Summary({ recording, noFace, onNext }) {
  const counts = countLabels(recording.frames)
  return (
    <div className="space-y-3">
      <p role="status" className="text-sm font-medium text-green-700">
        Saved {fileName(recording)} to your downloads.
      </p>
      <dl className="grid max-w-xs grid-cols-2 gap-y-1 text-sm">
        {Object.entries(counts).map(([label, count]) => (
          <div key={label} className="contents">
            <dt className="text-slate-500">Frames: {label}</dt>
            <dd>{count}</dd>
          </div>
        ))}
        <dt className="text-slate-500">No face</dt>
        <dd>{noFace}</dd>
        <dt className="text-slate-500">Frames per second</dt>
        <dd>{recording.fps}</dd>
      </dl>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onNext} className={primaryButton}>
          Record another round
        </button>
        <button type="button" onClick={() => download(recording)} className={secondaryButton}>
          Download again
        </button>
      </div>
    </div>
  )
}
