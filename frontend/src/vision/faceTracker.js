// MediaPipe Face Landmarker, running in the browser. Video frames never leave this file (NFR-03).
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'
import { measureFace } from './gaze.js'

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
// Every second frame of a 30 FPS camera, which gives the 15 FPS target (NFR-02) and leaves time for the rest.
const MIN_FRAME_GAP_MS = 50

let loading = null

function create(delegate) {
  return FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFacialTransformationMatrixes: true,
    },
  )
}

// Loads the model once and keeps it. The GPU was faster in our test, so the CPU is only the backup.
// Call it only after consent, because MediaPipe sends usage data to Google.
export function loadFaceTracker() {
  loading ??= create('GPU')
    .catch(() => create('CPU'))
    .catch((error) => {
      loading = null // so the next call can try again
      throw error
    })
  return loading
}

// Calls onFace with each frame's numbers, or null when no face is seen. Returns a function that stops it.
export function trackFace(landmarker, video, onFace, onError) {
  let stopped = false
  let handle = 0
  let last = -Infinity

  function onFrame() {
    if (stopped) return
    const now = performance.now()
    if (now - last >= MIN_FRAME_GAP_MS) {
      last = now
      try {
        const result = landmarker.detectForVideo(video, now)
        const landmarks = result.faceLandmarks[0]
        const matrix = result.facialTransformationMatrixes[0]?.data
        onFace(landmarks && matrix ? measureFace(landmarks, matrix, video.videoWidth / video.videoHeight) : null)
      } catch (error) {
        stopped = true
        onError(error)
        return
      }
    }
    handle = video.requestVideoFrameCallback(onFrame)
  }

  handle = video.requestVideoFrameCallback(onFrame)
  return () => {
    stopped = true
    video.cancelVideoFrameCallback(handle)
  }
}
