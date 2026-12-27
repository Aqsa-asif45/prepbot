// Turns face landmarks into angles, and angles into a gaze label (FR-14, FR-15).
// This is the simple baseline: fixed angle limits around the user's own calibration.
// The trained classifier must beat it. TODO (B): ignore blinks, which look like a glance down.

// Outer corner, inner corner, iris centre, upper and lower eyelid of each eye in MediaPipe's 478 points.
const EYES = [
  { corners: [33, 133], iris: 468, lids: [159, 145] },
  { corners: [362, 263], iris: 473, lids: [386, 374] },
]
// An iris shift of one eye width is about this many degrees (eyeball radius 12 mm, eye width 30 mm).
const DEGREES_PER_EYE_WIDTH = 143
// A 14-inch screen at 60 cm reaches about 15 degrees to each side of its centre.
const AWAY_DEGREES = 15
// If the camera and screen baselines are closer than this, they cannot be told apart.
const MIN_SEPARATION_DEGREES = 2

const toDegrees = (radians) => (radians * 180) / Math.PI

// How far the iris sits from the middle of the eye, and how far the eye is open, both in eye widths.
// Follows the eye if the head tilts.
function measureEye(landmarks, aspect, { corners, iris, lids }) {
  const point = (i) => ({ x: landmarks[i].x * aspect, y: landmarks[i].y })
  let [a, b] = corners.map(point)
  if (a.x > b.x) [a, b] = [b, a] // always measure left to right in the picture
  const c = point(iris)
  const width = Math.hypot(b.x - a.x, b.y - a.y)
  const ux = (b.x - a.x) / width
  const uy = (b.y - a.y) / width
  const dx = c.x - (a.x + b.x) / 2
  const dy = c.y - (a.y + b.y) / 2
  const [top, bottom] = lids.map(point)
  return {
    iris: { right: (dx * ux + dy * uy) / width, down: (dy * ux - dx * uy) / width },
    openness: Math.hypot(top.x - bottom.x, top.y - bottom.y) / width,
  }
}

// One frame's numbers. Right and up are as seen in the camera picture, in degrees.
// `matrix` is MediaPipe's 4x4 face pose, stored column by column.
export function measureFace(landmarks, matrix, aspect) {
  const eyes = EYES.map((eye) => measureEye(landmarks, aspect, eye))
  const right = (eyes[0].iris.right + eyes[1].iris.right) / 2
  const down = (eyes[0].iris.down + eyes[1].iris.down) / 2
  const yaw = toDegrees(Math.atan2(matrix[8], matrix[10]))
  const pitch = toDegrees(Math.atan2(matrix[9], Math.hypot(matrix[8], matrix[10])))
  const roll = toDegrees(Math.atan2(matrix[1], matrix[0]))
  return {
    yaw,
    pitch,
    roll,
    gaze: [yaw + right * DEGREES_PER_EYE_WIDTH, pitch - down * DEGREES_PER_EYE_WIDTH],
    iris: eyes.map((eye) => eye.iris),
    openness: eyes.map((eye) => eye.openness),
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

// The middle value of every number in a list of measureFace results, in the same shape.
export function medianFeatures(faces) {
  const middle = (pick) => median(faces.map(pick))
  return {
    yaw: middle((face) => face.yaw),
    pitch: middle((face) => face.pitch),
    roll: middle((face) => face.roll),
    gaze: [0, 1].map((axis) => middle((face) => face.gaze[axis])),
    iris: [0, 1].map((eye) => ({
      right: middle((face) => face.iris[eye].right),
      down: middle((face) => face.iris[eye].down),
    })),
    openness: [0, 1].map((eye) => middle((face) => face.openness[eye])),
  }
}

// Each list holds the `gaze` of the frames where the user looked at that target.
// Returns { camera, screen }, or null if the two look the same.
export function makeCalibration(cameraGaze, screenGaze) {
  const middle = (list) => [0, 1].map((axis) => median(list.map((gaze) => gaze[axis])))
  const calibration = { camera: middle(cameraGaze), screen: middle(screenGaze) }
  return distance(calibration.camera, calibration.screen) < MIN_SEPARATION_DEGREES ? null : calibration
}

export function labelGaze(gaze, { camera, screen }) {
  const toCamera = distance(gaze, camera)
  const toScreen = distance(gaze, screen)
  if (Math.min(toCamera, toScreen) > AWAY_DEGREES) return 'away'
  return toCamera <= toScreen ? 'camera' : 'screen'
}
