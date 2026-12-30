import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Calibration from '../components/Calibration.jsx'
import InterviewerTile from '../components/InterviewerTile.jsx'
import MicMeter from '../components/MicMeter.jsx'
import { CameraIcon, MicIcon, WarningIcon } from '../components/icons.js'
import { notice, pageTitle, primaryButton, secondaryButton, textLink } from '../components/styles.js'
import { findFocus, labelAnswers } from '../results/analysis.js'
import { getReply } from '../api/client.js'
import { closing, greeting, moveOn, skipped } from '../session/interviewer.js'
import { addAnswer, redoAnswer, skipQuestion, startSession, useSession } from '../session/store.js'
import { useInterviewerVoice } from '../session/useInterviewerVoice.js'
import { labelGaze } from '../vision/gaze.js'
import { useFaceTracking } from '../vision/useFaceTracking.js'

const MAX_REPEATS = 2 // for each question, so a broken microphone cannot trap the user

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
    <section>
      <h1 className={pageTitle}>No role chosen yet</h1>
      <p className="mt-3 text-lg text-mist">Choose a role and settings before you start a session.</p>
      <Link to="/setup" className={`mt-8 ${primaryButton}`}>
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
  const label = labelAnswers(session.answers)[index]
  return (
    <Interview
      role={role}
      timeLimit={session.timeLimit}
      scoreContent={session.scoreContent}
      retry={index}
      retryLabel={label}
      tip={tip}
    />
  )
}

// With `retry`, the index of an answer, it asks only that question and replaces the answer.
function Interview({ role, timeLimit, scoreContent, usedFallback, retry, retryLabel, tip }) {
  const retrying = retry != null
  const navigate = useNavigate()
  const [phase, setPhase] = useState('permission') // permission | calibration | question | recording | thinking | closing
  const [opening, setOpening] = useState(false)
  const [hasCamera, setHasCamera] = useState(false)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0) // of the main question; a follow-up keeps it
  // What the interviewer says now: `lead` first, then the question. `text` can be simpler words for the same question.
  const [turn, setTurn] = useState(() => ({
    lead: retrying ? 'Let us try this question again.' : greeting(role.title),
    question: role.questions[0],
    text: role.questions[0].text,
    repeats: 0,
  }))
  const [secondsLeft, setSecondsLeft] = useState(timeLimit)
  const [stream, setStream] = useState(null) // for the mic bars

  const [calibration, setCalibration] = useState(null) // { camera, screen }, or null if skipped

  const mountedRef = useRef(true)
  const streamRef = useRef(null)
  const videoRef = useRef(null)
  const recorderRef = useRef(null)
  const leaveRef = useRef(null) // aborts the wait for a reply
  const followUpsRef = useRef(0)
  const face = useFaceTracking(videoRef, hasCamera)
  const [voiceOn, setVoiceOn] = useState(true)
  const { voice, speaking, say, stop: stopVoice } = useInterviewerVoice()

  // The interviewer asks each question aloud. It goes quiet when the answer starts, so the mic does not hear it.
  useEffect(() => {
    if ((phase !== 'question' && phase !== 'closing') || !voiceOn) return undefined
    say(`${turn.lead} ${turn.text}`)
    return stopVoice
  }, [phase, turn, voiceOn, say, stopVoice])

  // Turn the camera and mic off when the user leaves.
  useEffect(() => {
    mountedRef.current = true
    leaveRef.current = new AbortController()
    return () => {
      mountedRef.current = false
      leaveRef.current.abort()
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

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
        if (retrying) {
          redoAnswer(retry, audio, visionPayload)
          showResults()
        } else respond(audio, visionPayload)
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

  // The interviewer reacts to the answer, then asks a follow-up, says the question again or moves on.
  async function respond(audio, visionPayload) {
    const { question, repeats } = turn
    const isFollowUp = question.kind === 'follow_up'
    let reply = { action: 'next', say: '' }
    if (scoreContent) {
      setPhase('thinking')
      reply = await getReply({
        audio,
        question,
        roleTitle: role.title,
        // At most one for each question, and for about half of the questions.
        canFollowUp: !isFollowUp && followUpsRef.current < Math.ceil(role.questions.length / 2),
        canRepeat: repeats < MAX_REPEATS,
        signal: leaveRef.current.signal,
      })
    }
    if (reply.action === 'repeat') {
      // The user did not answer yet, so this recording is not kept.
      ask({ lead: reply.say, question, text: reply.question.text, repeats: repeats + 1 })
      return
    }
    // The full analysis starts only now, so it does not slow the reply down.
    addAnswer(question, audio, visionPayload)
    if (!mountedRef.current) return
    if (reply.action === 'follow_up') {
      followUpsRef.current += 1
      ask({ lead: reply.say, question: reply.question, text: reply.question.text, repeats: 0 })
    } else goToNext((next) => moveOn(reply.say, next))
  }

  function ask(nextTurn) {
    setTurn(nextTurn)
    setSecondsLeft(timeLimit)
    setPhase('question')
  }

  function skip() {
    if (retrying) {
      showResults()
      return
    }
    // Skipping a follow-up leaves no gap in the results: the question itself was answered.
    if (turn.question.kind !== 'follow_up') skipQuestion(turn.question)
    goToNext(skipped)
  }

  // `leadTo` makes the words before the next question, or before the goodbye when there is none.
  function goToNext(leadTo) {
    const next = role.questions[index + 1]
    if (next) {
      setIndex(index + 1)
      ask({ lead: leadTo(next), question: next, text: next.text, repeats: 0 })
    } else {
      setTurn({ ...turn, lead: leadTo(null), text: closing() })
      setPhase('closing')
    }
  }

  function showResults() {
    navigate('/results', { replace: true, state: { show: retry } })
  }

  const recording = phase === 'recording'
  const thinking = phase === 'thinking'
  const closed = phase === 'closing'
  const inCall = phase === 'question' || recording || thinking || closed

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      {usedFallback && (
        <p role="status" className={notice}>
          We could not make questions for your own role right now, so these are from the closest ready-made role.
        </p>
      )}

      {phase === 'permission' && (
        <div className="max-w-3xl space-y-6">
          <h1 className={pageTitle}>{retrying ? 'Try this question again' : `${role.title} interview`}</h1>
          <p className="text-lg text-mist">
            {retrying
              ? `${role.questions[0].text} You have up to ${timeLimit} seconds.`
              : `${role.questions.length} questions, up to ${timeLimit} seconds each. You start each answer when you are ready.`}
          </p>
          <ul className="space-y-4 rounded-3xl bg-panel p-6 leading-relaxed">
            <li className="flex gap-2">
              <CameraIcon className="h-5 w-5 shrink-0 text-glow" aria-hidden />
              Your camera video stays in this browser and is not recorded.
            </li>
            <li className="flex gap-2">
              <MicIcon className="h-5 w-5 shrink-0 text-glow" aria-hidden />
              Your voice is recorded only while you answer. The backend measures it, then deletes its copy.
              {scoreContent && ' The text of your answer goes to an AI, so the interviewer can reply and you get scores.'}
            </li>
          </ul>
          <button type="button" onClick={openPreview} disabled={opening} className={primaryButton}>
            {opening ? 'Waiting for permission…' : 'Turn on camera and mic'}
          </button>
        </div>
      )}

      {inCall && (
        <div className="space-y-3">
          {!retrying && (
            <div aria-hidden className="flex gap-2">
              {role.questions.map((question, i) => (
                <span
                  key={question.id}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
                    closed || i < index ? 'bg-mint' : i === index ? 'bg-glow' : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          )}
          <p className="text-mist">
            {role.title} interview ·{' '}
            {retrying ? `Question ${retryLabel} again` : closed ? 'Finished' : `Question ${index + 1} of ${role.questions.length}`}
            {!retrying && !closed && turn.question.kind === 'follow_up' && ' · Follow-up'}
          </p>
        </div>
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
          <InterviewerTile state={speaking ? 'speaking' : recording ? 'listening' : thinking ? 'thinking' : 'waiting'} />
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
          className={`relative aspect-square overflow-hidden rounded-3xl bg-black/40 sm:aspect-video ${
            recording ? 'outline outline-4 outline-red-500' : ''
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
            <p className="flex h-full flex-col items-center justify-center gap-2 text-mist">
              <MicIcon className="h-8 w-8" aria-hidden />
              Audio only
            </p>
          )}
          {hasCamera && face.faceMissing && !closed && (
            <p role="alert" className="absolute inset-x-3 top-3 flex gap-2 rounded-xl bg-cream p-2.5 text-xs font-medium text-bark sm:text-sm">
              <WarningIcon className="hidden h-5 w-5 shrink-0 text-[#b4530f] sm:block" aria-hidden />
              Your face is not visible. Move into the picture or add some light.
            </p>
          )}
          <p className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
            You
            <MicMeter stream={stream} />
          </p>
        </div>
      </div>

      {inCall && (
        <div className="space-y-4">
          <div aria-live="polite" className="max-w-4xl space-y-1.5">
            {!thinking && <p className="text-lg text-mist">{turn.lead}</p>}
            <h1 className={`text-2xl font-semibold leading-snug md:text-3xl ${thinking ? 'text-mist' : 'text-cream'}`}>{turn.text}</h1>
          </div>
          {tip && !recording && (
            <p className="max-w-prose text-sm text-cream">
              <span className="font-semibold text-glow">This time, work on: {tip.title}.</span> {tip.text}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {!thinking && !closed && (
              <p
                className={`text-4xl font-semibold tabular-nums ${recording && secondsLeft <= 10 ? 'text-alert' : 'text-cream'}`}
              >
                {formatTime(secondsLeft)}
              </p>
            )}
            {thinking ? null : closed ? (
              <button type="button" onClick={showResults} className={primaryButton}>
                See my results
              </button>
            ) : recording ? (
              <button type="button" onClick={stopRecording} className={primaryButton}>
                Finish answer
              </button>
            ) : (
              <>
                <button type="button" onClick={startRecording} className={primaryButton}>
                  Start answer
                </button>
                <button type="button" onClick={skip} className={secondaryButton}>
                  {retrying ? 'Back to results' : 'Skip question'}
                </button>
              </>
            )}
            <p role="status" className="flex items-center gap-2 text-sm text-mist">
              {recording && <span className="h-2.5 w-2.5 rounded-full bg-red-500 motion-safe:animate-pulse" aria-hidden />}
              {recording ? 'Recording your voice' : thinking ? 'The interviewer is thinking about your answer…' : 'Not recording'}
            </p>
            <div className="flex flex-wrap gap-4 sm:ml-auto">
              {voice ? (
                <>
                  {voiceOn && phase === 'question' && (
                    <button type="button" onClick={() => say(turn.text)} className={textLink}>
                      Repeat question
                    </button>
                  )}
                  <button type="button" onClick={() => setVoiceOn(!voiceOn)} className={textLink}>
                    {voiceOn ? 'Turn voice off' : 'Turn voice on'}
                  </button>
                </>
              ) : (
                <span className="text-sm text-mist">No voice on this device</span>
              )}
            </div>
          </div>
          {!hasCamera ? (
            <p className="text-sm text-mist">
              Your camera is off or blocked, so eye contact and head movement will not be measured.
            </p>
          ) : face.status === 'failed' ? (
            <p className="text-sm text-mist">
              Face tracking is not working, so eye contact and head movement will not be measured.
            </p>
          ) : (
            calibration && (
              <p className="text-sm text-mist">For eye contact, look at your camera, not at the interviewer’s picture.</p>
            )
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-alert">
          {error}
        </p>
      )}
    </section>
  )
}
