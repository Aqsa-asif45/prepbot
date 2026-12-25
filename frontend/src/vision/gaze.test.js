// Run with: npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { labelGaze, makeCalibration, measureFace } from './gaze.js'

// A face looking straight ahead, with each iris moved by (dx, dy) eye widths.
function face(dx = 0, dy = 0) {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }))
  const eye = (left, right, iris, x) => {
    points[left] = { x, y: 0.5 }
    points[right] = { x: x + 0.1, y: 0.5 }
    points[iris] = { x: x + 0.05 + dx * 0.1, y: 0.5 + dy * 0.1 }
  }
  eye(33, 133, 468, 0.3)
  eye(362, 263, 473, 0.6)
  return points
}

// Column-by-column rotation: first up/down (pitch), then left/right (yaw).
function pose(yaw = 0, pitch = 0) {
  const [y, p] = [yaw, pitch].map((d) => (d * Math.PI) / 180)
  const forward = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)]
  return [Math.cos(y), 0, -Math.sin(y), 0, 0, 1, 0, 0, ...forward, 0, 0, 0, -50, 1]
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`)

test('reads head angles', () => {
  const { yaw, pitch, roll } = measureFace(face(), pose(20, -10), 1)
  near(yaw, 20)
  near(pitch, -10)
  near(roll, 0)
})

test('eyes and head add up in the same direction', () => {
  near(measureFace(face(0.05), pose(5), 1).gaze[0], 5 + 7.15)
  near(measureFace(face(0, 0.05), pose(0, -5), 1).gaze[1], -5 - 7.15)
})

test('looking at the camera with the head turned still counts as the camera', () => {
  const calibration = { camera: [0, 0], screen: [0, -10] }
  const { gaze } = measureFace(face(-0.07), pose(10), 1)
  assert.equal(labelGaze(gaze, calibration), 'camera')
})

test('labels camera, screen and away', () => {
  const calibration = { camera: [2, 1], screen: [2, -9] }
  assert.equal(labelGaze([3, 0], calibration), 'camera')
  assert.equal(labelGaze([0, -8], calibration), 'screen')
  assert.equal(labelGaze([12, -10], calibration), 'screen')
  assert.equal(labelGaze([30, 0], calibration), 'away')
  assert.equal(labelGaze([2, -30], calibration), 'away')
})

test('calibration uses the middle value, so one bad frame does not matter', () => {
  const calibration = makeCalibration([[0, 0], [1, 1], [90, 90]], [[0, -10], [0, -10], [0, -10]])
  assert.deepEqual(calibration, { camera: [1, 1], screen: [0, -10] })
})

test('calibration fails when both targets look the same', () => {
  assert.equal(makeCalibration([[0, 0]], [[1, -1]]), null)
})
