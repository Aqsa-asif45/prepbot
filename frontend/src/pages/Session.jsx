import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Calibration from '../components/Calibration.jsx'
import { CameraIcon, InterviewerIcon, MicIcon, VoiceIcon, WarningIcon } from '../components/icons.js'
import { addAnswer, skipQuestion, startSession } from '../session/store.js'
import { useInterviewerVoice } from '../session/useInterviewerVoice.js'
import { labelGaze } from '../vision/gaze.js'
import { useFaceTracking } from '../vision/useFaceTracking.js'

const primaryButton =
  'rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50'

const textButton = 'text-sm font-medium text-indigo-600 underline hover:text-indigo-800'

function Interviewer({ status, speaking, children }) {
  const Icon = speaking ? VoiceIcon : InterviewerIcon
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-slate-300 bg-white p-4">
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
          speaking ? 'bg-indigo-600 text-white motion-safe:animate-pulse' : 'bg-indigo-50 text-indigo-600'
        }`}
      >
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <div className="mr-auto">
        <p className="text-sm font-medium text-slate-900">Interviewer</p>
        <p className="text-sm text-slate-600">{status}</p>
      </div>
      {children}
    </div>
  )
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

// Asks for camera and mic. If the camera is blocked or missing, tries the mic alone (FR-09).
async function openDevices() {
  try {
    return await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: true })
  } catch {
    return navigator.mediaDevices.getUserMedia({ audio: true })
  }
}

const round = (value) => Math.round(value * 10) / 10

// Collects the numbers for one answer. finish() returns the VisionPayload, or null if no frame was measured.
// Only these numbers leave the browser, never the video (NFR-03).
function recordVision(subscribe, calibration) {
  const startedAt = performance.now()
  const seconds = () => (performance.now() - startedAt) / 1000
  const frames = []
  const unsubscribe = subscribe((face) => {
    const t = Math.round(seconds() * 100) / 100
    if (!face) frames.push({ t, gaze: 'untracked' })
    else
      frames.push({
        t,
        gaze: calibration && labelGaze(face.gaze, calibration),
        yaw: round(face.yaw),
        pitch: round(face.pitch),
        roll: round(face.roll),
      })
  })
  return {
    finish() {
      unsubscribe()
      const duration = seconds()
      if (!frames.length) return null
      return { fps: round(frames.length / duration), duration_s: round(duration), calibration, frames }
    },
  }
}

// Session page (FR-05 to FR-10).
// Only audio is recorded. Each answer is analysed in the background during the next question.
export default function Session() {
  // Set by the Setup page; empty if this page was opened directly.
  const { role, timeLimit, scoreContent = false, usedFallback } = useLocation().state ?? {}
  if (!role) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">No role chosen yet</h1>
        <p className="text-sm text-slate-600">Choose a role and settings before you start a session.</p>
        <Link to="/setup" className={`inline-block ${primaryButton}`}>
          Go to setup
        </Link>
      </section>
    )
  }
  return <Interview role={role} timeLimit={timeLimit} scoreContent={scoreContent} usedFallback={usedFallback} />
}

function Interview({ role, timeLimit, scoreContent, usedFallback }) {
  const navigate = useNavigate()
  const [phase, setPhase] = useState('permission') // permission | calibration | question | recording
  const [opening, setOpening] = useState(false)
  const [hasCamera, setHasCamera] = useState(false)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(timeLimit)

  const [calibration, setCalibration] = useState(null) // { camera, screen }, or null if skipped

  const mountedRef = useRef(true)
  const streamRef = useRef(null)
  const videoRef = useRef(null)
  const recorderRef = useRef(null)
  const face = useFaceTracking(videoRef, hasCamera)
  const [voiceOn, setVoiceOn] = useState(true)
  const { voice, speaking, say, stop: stopVoice } = useInterviewerVoice()

  // The interviewer asks each question aloud. It goes quiet when the answer starts, so the mic does not hear it.
  useEffect(() => {
    if (phase !== 'question' || !voiceOn) return undefined
    const opening =
      index === 0
        ? `Hello, and welcome to your ${role.title} interview. Here is the first question.`
        : 'Thank you. Next question.'
    say(`${opening} ${role.questions[index].text}`)
    return stopVoice
  }, [phase, index, voiceOn, role, say, stopVoice])

  // Turn the camera and mic off when the user leaves.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // Countdown. It uses the clock, so a slow or hidden tab cannot stretch the time limit.
  useEffect(() => {
    if (phase !== 'recording') return undefined
    const endsAt = Date.now() + timeLimit * 1000
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left === 0) stopRecording()
    }, 250)
    return () => clearInterval(timer)
  }, [phase, timeLimit])

  async function openPreview() {
    setOpening(true)
    setError('')
    try {
      const stream = await openDevices()
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const camera = stream.getVideoTracks()[0]
      if (camera) {
        videoRef.current.srcObject = stream
        camera.onended = () => {
          setHasCamera(false)
          setPhase((current) => (current === 'calibration' ? 'question' : current))
        }
      }
      setHasCamera(Boolean(camera))
      startSession(role, scoreContent)
      setPhase(camera ? 'calibration' : 'question')
    } catch (err) {
      setError(
        err.name === 'NotAllowedError'
          ? 'PrepBot needs your microphone. Allow it from the icon next to the address bar, then try again.'
          : 'No working microphone was found. Connect one, close other apps that use it, then try again.',
      )
    }
    setOpening(false)
  }

  function startRecording() {
    setError('')
    try {
      const recorder = new MediaRecorder(new MediaStream(streamRef.current.getAudioTracks()))
      const chunks = []
      let vision = null
      recorder.ondataavailable = (event) => chunks.push(event.data)
      // Also runs by itself if the mic is unplugged, so the answer so far is kept.
      recorder.onstop = () => {
        const visionPayload = vision.finish()
        if (!mountedRef.current) return
        addAnswer(role.questions[index], new Blob(chunks, { type: recorder.mimeType }), visionPayload)
        goToNext()
      }
      recorder.start()
      vision = recordVision(face.subscribe, calibration)
      recorderRef.current = recorder
      setSecondsLeft(timeLimit)
      setPhase('recording')
    } catch {
      setError('The microphone stopped working. Check that it is connected, then start the session again.')
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  function skip() {
    skipQuestion(role.questions[index])
    goToNext()
  }

  function goToNext() {
    if (index + 1 < role.questions.length) {
      setIndex(index + 1)
      setSecondsLeft(timeLimit)
      setPhase('question')
    } else {
      navigate('/results', { replace: true })
    }
  }

  const recording = phase === 'recording'

  return (
    <section className="space-y-6">
      {usedFallback && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          We could not make questions for your own role right now, so these are from the closest ready-made role.
        </p>
      )}

      {phase === 'permission' && (
        <div className="max-w-2xl space-y-4">
          <h1 className="text-2xl font-semibold text-slate-900">{role.title} interview</h1>
          <p className="text-sm text-slate-600">
            {role.questions.length} questions, up to {timeLimit} seconds each. You start each answer when you are ready.
          </p>
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex gap-2">
              <CameraIcon className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
              Your camera video stays in this browser and is not recorded.
            </li>
            <li className="flex gap-2">
              <MicIcon className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
              Your voice is recorded only while you answer. The backend measures it, then deletes its copy.
              {scoreContent && ' The text of your answer goes to an AI to be scored.'}
            </li>
          </ul>
          <button type="button" onClick={openPreview} disabled={opening} className={primaryButton}>
            {opening ? 'Waiting for permission…' : 'Turn on camera and mic'}
          </button>
        </div>
      )}

      {/* Always in the page, so the preview can attach before the first question shows. */}
      <div className={phase !== 'permission' ? 'grid items-start gap-6 md:grid-cols-[3fr_2fr]' : 'hidden'}>
        {phase === 'calibration' ? (
          <Calibration
            status={face.status}
            subscribe={face.subscribe}
            onDone={(result) => {
              setCalibration(result)
              setPhase('question')
            }}
          />
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-slate-500">
              Question {index + 1} of {role.questions.length}
            </p>
            <Interviewer
              status={speaking ? 'Speaking' : recording ? 'Listening to you' : 'Waiting for you to start'}
              speaking={speaking}
            >
              {voice ? (
                <>
                  {voiceOn && !recording && (
                    <button type="button" onClick={() => say(role.questions[index].text)} className={textButton}>
                      Repeat question
                    </button>
                  )}
                  <button type="button" onClick={() => setVoiceOn(!voiceOn)} className={textButton}>
                    {voiceOn ? 'Turn voice off' : 'Turn voice on'}
                  </button>
                </>
              ) : (
                <span className="text-sm text-slate-500">No voice on this device</span>
              )}
            </Interviewer>
            <h1 className="text-2xl font-semibold text-slate-900">{role.questions[index].text}</h1>
            <p className={`text-4xl font-semibold tabular-nums ${recording && secondsLeft <= 10 ? 'text-red-600' : 'text-slate-900'}`}>
              {formatTime(secondsLeft)}
            </p>
            <div className="flex flex-wrap gap-3">
              {recording ? (
                <button type="button" onClick={stopRecording} className={primaryButton}>
                  Finish answer
                </button>
              ) : (
                <>
                  <button type="button" onClick={startRecording} className={primaryButton}>
                    Start answer
                  </button>
                  <button type="button" onClick={skip} className={secondaryButton}>
                    Skip question
                  </button>
                </>
              )}
            </div>
            <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
              {recording && <span className="h-2.5 w-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden />}
              {recording ? 'Recording your voice' : 'Not recording'}
            </p>
          </div>
        )}

        <div className="space-y-3">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Your camera preview"
            className={`w-full -scale-x-100 rounded-lg bg-slate-200 ${hasCamera ? '' : 'hidden'}`}
          />
          {hasCamera && face.faceMissing && (
            <p role="alert" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <WarningIcon className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />
              Your face is not visible. Move into the picture or add some light.
            </p>
          )}
          {hasCamera && face.status === 'failed' && phase !== 'calibration' && (
            <p className="text-sm text-slate-600">
              Face tracking is not working, so eye contact and head movement will not be measured.
            </p>
          )}
          {!hasCamera && (
            <p className="flex gap-2 rounded-lg border border-slate-300 bg-white p-4 text-sm text-slate-700">
              <WarningIcon className="h-5 w-5 shrink-0 text-amber-500" aria-hidden />
              Audio only. Your camera is off or blocked, so eye contact and head movement will not be measured.
            </p>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}
