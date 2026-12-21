import { useEffect, useRef, useState } from 'react'
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'

// Phase 0 spike (member B): MediaPipe Face Landmarker frame rate on this laptop.
// Open it at /spike/face. Remove this page and its route once the real tracker is in src/vision.
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const TEST_SECONDS = 30
const TARGET_FPS = 15 // SRS performance requirement
const IRIS_CENTRES = [468, 473]

// Counts new camera frames for 2 seconds. Must run before tracking starts, because tracking
// slows the browser down and would make the camera look slow.
function measureCameraFps(video) {
  return new Promise((resolve) => {
    let first = null
    let last = null
    let handle = 0
    const onFrame = (now, { presentedFrames }) => {
      last = { now, presentedFrames }
      first ??= last
      handle = video.requestVideoFrameCallback(onFrame)
    }
    handle = video.requestVideoFrameCallback(onFrame)
    setTimeout(() => {
      video.cancelVideoFrameCallback(handle)
      const ms = first ? last.now - first.now : 0
      resolve(ms ? ((last.presentedFrames - first.presentedFrames) * 1000) / ms : 0)
    }, 2000)
  })
}

// Records the mic while tracking runs, as a real session does. The audio is only counted, then dropped.
function recordAudio(stream) {
  const recorder = new MediaRecorder(new MediaStream(stream.getAudioTracks()))
  let bytes = 0
  recorder.ondataavailable = (event) => {
    bytes += event.data.size
  }
  recorder.start()
  return {
    finish: () =>
      new Promise((resolve) => {
        if (recorder.state === 'inactive') {
          resolve(bytes)
          return
        }
        recorder.onstop = () => resolve(bytes)
        recorder.stop()
      }),
  }
}

function drawFace(canvas, video, landmarks) {
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  if (!landmarks) return
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#22c55e'
  landmarks.forEach((p) => ctx.fillRect(p.x * canvas.width - 1, p.y * canvas.height - 1, 2, 2))
  ctx.fillStyle = '#ef4444'
  IRIS_CENTRES.forEach((i) => {
    const p = landmarks[i]
    if (p) ctx.fillRect(p.x * canvas.width - 3, p.y * canvas.height - 3, 6, 6)
  })
}

export default function SpikeFace() {
  const [status, setStatus] = useState('idle') // idle | loading | running | done | error
  const [delegate, setDelegate] = useState('GPU')
  const [withMic, setWithMic] = useState(true)
  const [live, setLive] = useState(null) // { fps, faceSeen, secondsLeft }
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const runRef = useRef(null)

  function stop() {
    const run = runRef.current
    if (!run) return
    runRef.current = null
    clearInterval(run.timer)
    run.stream?.getTracks().forEach((track) => track.stop())
    run.landmarker?.close()
  }

  // Turn the camera off if the user leaves the page during the test.
  useEffect(() => stop, [])

  function fail(message) {
    stop()
    setError(message)
    setStatus('error')
  }

  async function start() {
    stop()
    const run = {}
    runRef.current = run
    setStatus('loading')
    setError('')
    setLive(null)
    setResult(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: withMic,
      })
      run.stream = stream
      if (runRef.current !== run) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      videoRef.current.srcObject = stream
      await videoRef.current.play()
      run.cameraFps = await measureCameraFps(videoRef.current)
      if (runRef.current !== run) return
    } catch (err) {
      if (runRef.current !== run) return
      fail(
        err.name === 'NotAllowedError'
          ? 'The browser blocked the camera or microphone. Allow it from the icon next to the address bar, then try again.'
          : `Could not start the camera or microphone: ${err.message}`,
      )
      return
    }

    try {
      const landmarker = await FaceLandmarker.createFromOptions(
        { wasmLoaderPath, wasmBinaryPath },
        {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFacialTransformationMatrixes: true, // needed for head pose, so include its cost
        },
      )
      if (runRef.current !== run) {
        landmarker.close()
        return
      }
      run.landmarker = landmarker
    } catch (err) {
      if (runRef.current !== run) return
      fail(`Could not load the face model: ${err.message}. Check your internet, or try the other processor.`)
      return
    }

    try {
      if (withMic) run.audio = recordAudio(run.stream)
    } catch (err) {
      fail(`Could not record the microphone: ${err.message}`)
      return
    }
    setStatus('running')
    measure(run)
  }

  function measure(run) {
    const video = videoRef.current
    let begin = 0
    let windowStart = 0
    let windowFrames = 0
    let frames = 0
    let framesWithFace = 0
    let busyMs = 0
    let lowestFps = Infinity
    let faceSeen = false

    // Runs once per new camera frame. Do not use requestAnimationFrame with video.currentTime here:
    // for a live camera that counts the same frame many times.
    function onFrame() {
      if (runRef.current !== run) return
      try {
        const before = performance.now()
        const landmarks = run.landmarker.detectForVideo(video, before).faceLandmarks[0]
        const after = performance.now()
        faceSeen = Boolean(landmarks)
        drawFace(canvasRef.current, video, landmarks)
        if (!begin) {
          // The first frame is slow because the model warms up, so timing starts after it.
          begin = after
          windowStart = after
        } else {
          frames += 1
          windowFrames += 1
          busyMs += after - before
          if (landmarks) framesWithFace += 1
        }
      } catch (err) {
        fail(`Face tracking stopped: ${err.message}. Try the other processor.`)
        return
      }
      video.requestVideoFrameCallback(onFrame)
    }

    // A separate timer, so the test still ends if the camera stops sending frames.
    async function onSecond() {
      if (!begin) return
      const now = performance.now()
      const elapsed = (now - begin) / 1000
      if (now - windowStart >= 900) {
        const fps = (windowFrames * 1000) / (now - windowStart)
        lowestFps = Math.min(lowestFps, fps)
        windowStart = now
        windowFrames = 0
        setLive({ fps, faceSeen, secondsLeft: Math.max(0, Math.ceil(TEST_SECONDS - elapsed)) })
      }
      if (elapsed >= TEST_SECONDS) {
        clearInterval(run.timer)
        const measured = {
          delegate,
          averageFps: frames / elapsed,
          lowestFps,
          cameraFps: run.cameraFps,
          msPerFrame: frames ? busyMs / frames : 0,
          facePercent: frames ? (framesWithFace / frames) * 100 : 0,
        }
        const audioBytes = run.audio ? await run.audio.finish() : null
        if (runRef.current !== run) return
        setResult({ ...measured, audioBytes })
        setStatus('done')
        stop()
      }
    }

    video.requestVideoFrameCallback(onFrame)
    run.timer = setInterval(onSecond, 1000)
  }

  const busy = status === 'loading' || status === 'running'
  const passed = result && result.averageFps >= TARGET_FPS

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-900">Face tracking test</h1>
        <p className="text-sm text-slate-600">
          Look at the camera for {TEST_SECONDS} seconds and keep this tab in front. Video stays in your browser: it is
          not recorded or uploaded. Audio is recorded only to test the speed, then thrown away.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={start}
          disabled={busy}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {status === 'loading' ? 'Loading…' : status === 'running' ? 'Testing…' : 'Start test'}
        </button>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Run on
          <select
            value={delegate}
            onChange={(event) => setDelegate(event.target.value)}
            disabled={busy}
            className="rounded-md border border-slate-300 bg-white px-2 py-1"
          >
            <option value="GPU">GPU</option>
            <option value="CPU">CPU</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={withMic}
            onChange={(event) => setWithMic(event.target.checked)}
            disabled={busy}
          />
          Record the mic too
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {status === 'running' && (
        <p className="text-sm">
          {live
            ? `${live.fps.toFixed(1)} FPS · ${live.faceSeen ? 'face found' : 'no face found'} · ${live.secondsLeft} s left`
            : 'Warming up…'}
        </p>
      )}

      {/* Mirrored, so it behaves like a mirror for the user. */}
      <div className={`relative max-w-md -scale-x-100 ${busy ? '' : 'hidden'}`}>
        <video ref={videoRef} muted playsInline className="w-full rounded-md bg-slate-200" />
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      </div>

      {result && (
        <div className="space-y-3">
          <dl className="grid max-w-md grid-cols-2 gap-y-1 text-sm">
            <dt className="text-slate-500">Ran on</dt>
            <dd>{result.delegate}</dd>
            <dt className="text-slate-500">Average FPS</dt>
            <dd>{result.averageFps.toFixed(1)}</dd>
            <dt className="text-slate-500">Lowest FPS in any second</dt>
            <dd>{result.lowestFps.toFixed(1)}</dd>
            <dt className="text-slate-500">Camera alone</dt>
            <dd>{result.cameraFps.toFixed(1)} FPS</dd>
            <dt className="text-slate-500">Time per frame</dt>
            <dd>{result.msPerFrame.toFixed(1)} ms</dd>
            <dt className="text-slate-500">Face found</dt>
            <dd>{result.facePercent.toFixed(0)}% of frames</dd>
            <dt className="text-slate-500">Mic recording</dt>
            <dd>{result.audioBytes === null ? 'off' : `${Math.round(result.audioBytes / 1024)} KB recorded`}</dd>
          </dl>
          <p role="status" className={`text-sm font-medium ${passed ? 'text-green-700' : 'text-red-700'}`}>
            {passed
              ? `Works: at least ${TARGET_FPS} FPS on this laptop.`
              : result.cameraFps < TARGET_FPS
                ? `Too slow: the camera itself gives fewer than ${TARGET_FPS} FPS. Add more light and try again.`
                : `Too slow: the target is ${TARGET_FPS} FPS. Try the other processor.`}
          </p>
        </div>
      )}
    </section>
  )
}
