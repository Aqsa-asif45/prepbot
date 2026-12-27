import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Calibration from '../components/Calibration.jsx'
import InterviewerTile from '../components/InterviewerTile.jsx'
import MicMeter from '../components/MicMeter.jsx'
import { CameraIcon, MicIcon, WarningIcon } from '../components/icons.js'
import { findFocus } from '../results/analysis.js'
import { addAnswer, redoAnswer, skipQuestion, startSession, useSession } from '../session/store.js'
import { useInterviewerVoice } from '../session/useInterviewerVoice.js'
import { labelGaze } from '../vision/gaze.js'
import { useFaceTracking } from '../vision/useFaceTracking.js'

const primaryButton =
  'rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50'
const secondaryButton =
  'rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50'

const textButton = 'text-sm font-medium text-indigo-600 underline hover:text-indigo-800'

const COUNT_FROM = 3 // seconds to get ready before the recording starts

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
      // The backend takes only these two. calibration.features stays in the browser.
      const sent = calibration && { camera: calibration.camera, screen: calibration.screen }
      return { fps: round(frames.length / duration), duration_s: round(duration), calibration: sent, frames }
    },
  }
}

// Session page (FR-05 to FR-10).
// Only audio is recorded. Each answer is analysed in the background during the next question.
export default function Session() {
  // Set by the Setup page, or { retry: index } by the Results page. Empty if this page was opened directly.
  const { role, timeLimit, scoreContent = false, usedFallback, retry } = useLocation().state ?? {}
  if (retry != null) return <Retry index={retry} />
  if (!role) return <NoRole />
  return <Interview role={role} timeLimit={timeLimit} scoreContent={scoreContent} usedFallback={usedFallback} />
}

function NoRole() {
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

// Asks one question of the current session again.
function Retry({ index }) {
  const session = useSession() // empty after a refresh
  const answer = session?.answers[index]
  const role = useMemo(
    () => answer && { ...session.role, questions: [answer.question] },
    [session?.role, answer?.question], // eslint-disable-line react-hooks/exhaustive-deps -- a new role repeats the question aloud
  )
  if (!role) return <NoRole />
  const tip = answer.status === 'done' ? findFocus(answer.result, answer.vision) : null
  return <Interview role={role} timeLimit={session.timeLimit} scoreContent={session.scoreContent} retry={index} tip={tip} />
}

// With `retry`, the index of an answer, it asks only that question and replaces the answer.
function Interview({ role, timeLimit, scoreContent, usedFallback, retry, tip }) {
  const retrying = retry != null
  const navigate = useNavigate()
  const [phase, setPhase] = useState('permission') // permission | calibration | question | countdown | recording
  const [opening, setOpening] = useState(false)
  const [hasCamera, setHasCamera] = useState(false)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(timeLimit)
  const [count, setCount] = useState(COUNT_FROM)
  const [stream, setStream] = useState(null) // for the mic bars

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
    let opening = 'Thank you. Next question.'
    if (retrying) opening = 'Let us try this question again.'
    else if (index === 0) opening = `Hello, and welcome to your ${role.title} interview. Here is the first question.`
    say(`${opening} ${role.questions[index].text}`)
    return stopVoice
  }, [phase, index, voiceOn, role, retrying, say, stopVoice])

  // Turn the camera and mic off when the user leaves.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // 3, 2, 1 before the recording starts.
  useEffect(() => {
    if (phase !== 'countdown') return undefined
    const timer = setTimeout(() => (count > 1 ? setCount(count - 1) : startRecording()), 1000)
    return () => clearTimeout(timer)
    // startRecording is new on every render, so listing it would restart the second again and again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, count])

  // Time left for the answer. It uses the clock, so a slow or hidden tab cannot stretch the time limit.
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
      setStream(stream)
      const camera = stream.getVideoTracks()[0]
      if (camera) {
        videoRef.current.srcObject = stream
        camera.onended = () => {
          setHasCamera(false)
          setPhase((current) => (current === 'calibration' ? 'question' : current))
        }
      }
      setHasCamera(Boolean(camera))
      if (!retrying) startSession(role, scoreContent, timeLimit)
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

  function startCountdown() {
    setError('')
    setCount(COUNT_FROM)
    setPhase('countdown')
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
        const audio = new Blob(chunks, { type: recorder.mimeType })
        if (retrying) redoAnswer(retry, audio, visionPayload)
        else addAnswer(role.questions[index], audio, visionPayload)
        goToNext()
      }
      recorder.start()
      vision = recordVision(face.subscribe, calibration)
      recorderRef.current = recorder
      setSecondsLeft(timeLimit)
      setPhase('recording')
    } catch {
      setError('The microphone stopped working. Check that it is connected, then start the session again.')
      setPhase('question')
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  function skip() {
    if (!retrying) skipQuestion(role.questions[index])
    goToNext()
  }

  function goToNext() {
    if (index + 1 < role.questions.length) {
      setIndex(index + 1)
      setSecondsLeft(timeLimit)
      setPhase('question')
    } else {
      navigate('/results', { replace: true, state: { show: retry } })
    }
  }

  const recording = phase === 'recording'
  const countingDown = phase === 'countdown'
  const inCall = phase === 'question' || countingDown || recording

  return (
    <section className="space-y-6">
      {usedFallback && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          We could not make questions for your own role right now, so these are from the closest ready-made role.
        </p>
      )}

      {phase === 'permission' && (
        <div className="max-w-2xl space-y-4">
          <h1 className="text-2xl font-semibold text-slate-900">{retrying ? 'Try this question again' : `${role.title} interview`}</h1>
          <p className="text-sm text-slate-600">
            {retrying
              ? `${role.questions[0].text} You have up to ${timeLimit} seconds.`
              : `${role.questions.length} questions, up to ${timeLimit} seconds each. You start each answer when you are ready.`}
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

      {inCall && (
        <p className="text-sm text-slate-500">
          {role.title} interview · {retrying ? `Question ${retry + 1} again` : `Question ${index + 1} of ${role.questions.length}`}
        </p>
      )}

      {/* Always in the page, so the preview can attach before the first question shows. */}
      <div
        className={
          phase === 'permission'
            ? 'hidden'
            : `grid items-start ${inCall ? 'grid-cols-2 gap-3 sm:gap-4' : 'gap-6 md:grid-cols-[3fr_2fr]'}`
        }
      >
        {inCall ? (
          <InterviewerTile state={speaking ? 'speaking' : recording ? 'listening' : 'waiting'} />
        ) : (
          <Calibration
            status={face.status}
            subscribe={face.subscribe}
            onDone={(result) => {
              setCalibration(result)
              setPhase('question')
            }}
          />
        )}

        <div
          className={`relative aspect-square overflow-hidden rounded-xl bg-slate-800 sm:aspect-video ${
            recording ? 'outline outline-4 outline-red-600' : ''
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Your camera preview"
            className={`h-full w-full -scale-x-100 object-cover ${hasCamera ? '' : 'hidden'}`}
          />
          {!hasCamera && (
            <p className="flex h-full flex-col items-center justify-center gap-2 text-sm text-slate-200">
              <MicIcon className="h-8 w-8" aria-hidden />
              Audio only
            </p>
          )}
          {hasCamera && face.faceMissing && !countingDown && (
            <p role="alert" className="absolute inset-x-2 top-2 flex gap-2 rounded-md bg-amber-50 p-2 text-xs text-amber-900 sm:text-sm">
              <WarningIcon className="hidden h-5 w-5 shrink-0 text-amber-500 sm:block" aria-hidden />
              Your face is not visible. Move into the picture or add some light.
            </p>
          )}
          {countingDown && (
            <p className="absolute inset-0 flex items-center justify-center bg-slate-900/60 text-7xl font-semibold text-white" aria-hidden>
              {count}
            </p>
          )}
          <p className="absolute bottom-2 left-2 flex items-center gap-2 rounded-md bg-slate-900/75 px-2 py-1 text-xs font-medium text-white">
            You
            <MicMeter stream={stream} />
          </p>
        </div>
      </div>

      {inCall && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold text-slate-900">{role.questions[index].text}</h1>
          {tip && !recording && (
            <p className="max-w-prose text-sm text-slate-700">
              <span className="font-semibold text-slate-900">This time, work on: {tip.title}.</span> {tip.text}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <p
              className={`text-4xl font-semibold tabular-nums ${recording && secondsLeft <= 10 ? 'text-red-600' : 'text-slate-900'}`}
            >
              {formatTime(secondsLeft)}
            </p>
            {recording ? (
              <button type="button" onClick={stopRecording} className={primaryButton}>
                Finish answer
              </button>
            ) : (
              <>
                <button type="button" onClick={startCountdown} disabled={countingDown} className={primaryButton}>
                  {countingDown ? 'Get ready…' : 'Start answer'}
                </button>
                {!countingDown && (
                  <button type="button" onClick={skip} className={secondaryButton}>
                    {retrying ? 'Back to results' : 'Skip question'}
                  </button>
                )}
              </>
            )}
            <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
              {recording && <span className="h-2.5 w-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden />}
              {recording ? 'Recording your voice' : countingDown ? 'Recording starts soon' : 'Not recording'}
            </p>
            <div className="flex flex-wrap gap-4 sm:ml-auto">
              {voice ? (
                <>
                  {voiceOn && phase === 'question' && (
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
            </div>
          </div>
          {!hasCamera ? (
            <p className="text-sm text-slate-600">
              Your camera is off or blocked, so eye contact and head movement will not be measured.
            </p>
          ) : face.status === 'failed' ? (
            <p className="text-sm text-slate-600">
              Face tracking is not working, so eye contact and head movement will not be measured.
            </p>
          ) : (
            calibration && (
              <p className="text-sm text-slate-600">For eye contact, look at your camera, not at the interviewer’s picture.</p>
            )
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}
