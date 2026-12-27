// What the gaze recording page asks for, and the file it saves. No React here, so it can be tested.

export const PREPARE_SECONDS = 4 // to read the instruction before recording starts
export const RECORD_MS = 10_000
export const SETTLE_MS = 1_500 // the eyes are still moving, so these frames are dropped

// `show` tells the page what to draw: top (text near the camera), dot, corners, text or middle.
export const INSTRUCTIONS = [
  { id: 'camera', label: 'camera', show: 'top', text: 'Look at the camera' },
  { id: 'camera-turned', label: 'camera', show: 'top', text: 'Turn your head a little, and keep looking at the camera' },
  { id: 'camera-talking', label: 'camera', show: 'top', text: 'Look at the camera while you talk about your day' },
  { id: 'screen-dot', label: 'screen', show: 'dot', text: 'Look at the dot in the middle' },
  { id: 'screen-corners', label: 'screen', show: 'corners', text: 'Follow the dot to the four corners' },
  { id: 'screen-reading', label: 'screen', show: 'text', text: 'Read the short text on the screen' },
  { id: 'away-left', label: 'away', show: 'middle', text: 'Look past the left edge of the screen' },
  { id: 'away-right', label: 'away', show: 'middle', text: 'Look past the right edge of the screen' },
  { id: 'away-up', label: 'away', show: 'middle', text: 'Look above the screen' },
  { id: 'away-down', label: 'away', show: 'middle', text: 'Look down at your desk' },
]

// A new random order every round, so the model cannot learn the order.
export function shuffle(list, random = Math.random) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// A code like p01, never a name.
export const isPersonCode = (code) => /^p\d{2}$/.test(code)

export const fileName = ({ person, round }) => `${person}_round${round}.json`

export function countLabels(frames) {
  const counts = { camera: 0, screen: 0, away: 0 }
  frames.forEach((frame) => counts[frame.label]++)
  return counts
}

// One row of the file. `t` is in seconds since the round started.
export function makeFrame(t, { id, label }, { yaw, pitch, roll, gaze, iris, openness }) {
  return { t: Math.round(t * 1000) / 1000, instruction: id, label, yaw, pitch, roll, gaze, iris, openness }
}
