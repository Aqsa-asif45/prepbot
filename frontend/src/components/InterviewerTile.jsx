import { useEffect, useRef } from 'react'

const LABELS = { speaking: 'Speaking', listening: 'Listening to you', thinking: 'Thinking', waiting: 'Waiting for you' }

// How the orb moves in each state: how far the dots travel, how fast the waves run, how fast it turns, and how
// many times a second it is drawn. While the user answers, the face is measured and needs 15 frames a second
// (NFR-02), so the orb is drawn less often then. In our test 24 a second took the face tracking down to 13.6.
const MOVES = {
  speaking: { energy: 0.95, speed: 2.6, turn: 0.2, fps: 24 },
  listening: { energy: 0.4, speed: 0.9, turn: 0.1, fps: 10 },
  thinking: { energy: 0.5, speed: 1.6, turn: 1.1, fps: 24 },
  waiting: { energy: 0.22, speed: 0.6, turn: 0.08, fps: 24 },
}
const COLOURS = ['#f5f2e6', '#ffa765', '#9fe8c5']
const DOT_COUNT = 480

const DOTS = Array.from({ length: DOT_COUNT }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / DOT_COUNT
  const r = Math.sqrt(1 - y * y)
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r]
})

// Dots of one colour and depth are drawn together, so a frame needs only six fills.
function drawOrb(context, width, height, { energy, wave, angle }) {
  const radius = Math.min(width, height) * 0.33
  const dot = radius / 56
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const groups = Array.from({ length: 6 }, () => new Path2D())
  for (const [x, y, z] of DOTS) {
    const push = Math.sin(y * 7 + wave) * Math.sin(x * 5 - wave * 0.7) * Math.sin(z * 3 + wave * 0.45)
    const k = 1 + push * 0.32 * energy
    const depth = (x * sin + z * cos) * k
    const scale = 1.9 / (1.9 - depth * 0.5)
    const px = width / 2 + (x * cos - z * sin) * k * radius * scale
    const py = height / 2 + y * k * radius * scale
    const size = dot * scale * (1 + Math.max(0, push * energy) * 1.6)
    const colour = push > 0.16 ? 1 : push < -0.2 ? 2 : 0
    const path = groups[colour + (depth > 0 ? 3 : 0)]
    path.moveTo(px + size, py)
    path.arc(px, py, size, 0, Math.PI * 2)
  }
  context.clearRect(0, 0, width, height)
  groups.forEach((path, i) => {
    context.globalAlpha = i < 3 ? 0.35 : 1
    context.fillStyle = COLOURS[i % 3]
    context.fill(path)
  })
}

// The interviewer's side of the call: the orb from the home page. It moves differently when it talks, listens,
// thinks or waits. It uses a plain canvas and not Three.js, because the face tracking needs the graphics card.
export default function InterviewerTile({ state }) {
  const canvasRef = useRef(null)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) return undefined
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const now = { ...MOVES.waiting, wave: 2, angle: 0.4 }
    let width = 0
    let height = 0
    let last = 0
    let frame = 0

    const sizes = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawOrb(context, width, height, now)
    })
    sizes.observe(canvas)

    function loop(time) {
      frame = requestAnimationFrame(loop)
      const target = MOVES[stateRef.current]
      if (time - last < 1000 / target.fps - 2) return
      const seconds = Math.min(0.1, (time - last) / 1000)
      last = time
      for (const key of ['energy', 'speed', 'turn']) now[key] += (target[key] - now[key]) * Math.min(1, seconds * 4)
      now.wave += now.speed * seconds
      now.angle += now.turn * seconds
      drawOrb(context, width, height, now)
    }
    if (!still) frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
    }
  }, [])

  return (
    <div
      className={`relative aspect-square overflow-hidden rounded-3xl bg-panel sm:aspect-video ${
        state === 'speaking' ? 'outline outline-4 outline-glow' : ''
      }`}
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
      <p className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
        Interviewer<span className="hidden sm:inline"> · {LABELS[state]}</span>
      </p>
    </div>
  )
}
