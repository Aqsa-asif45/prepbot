import { useMemo, useState } from 'react'
import { eyeContactOverTime, formatTime, paceOverTime } from '../results/analysis.js'

const LEAD_IN_S = 0.5 // start a little earlier, so the word itself is not cut off
const LOOKING = { camera: 'looking at the camera', elsewhere: 'looking away from the camera', unseen: 'face not seen' }
const EYE_COLOURS = { camera: 'bg-indigo-600', elsewhere: 'bg-slate-300', unseen: 'border border-dashed border-slate-400 bg-white' }
const PACE_TOP = 200 // words per minute at the top of the chart, unless someone is faster

function ticks(duration) {
  const step = [1, 2, 5, 10, 15, 30, 60].find((size) => duration / size <= 4) ?? 120
  return Array.from({ length: Math.floor(duration / step) + 1 }, (_, i) => i * step)
}

function Row({ label, height, children }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] items-center">
      <span className="text-sm text-slate-600">{label}</span>
      <div className={`relative ${height}`}>{children}</div>
    </div>
  )
}

// What happened when, in one answer: speed, fillers, pauses and eye contact on one time axis (FR-21).
// Click anywhere to listen from there.
export default function AnswerTimeline({ result, vision, time, duration, playFrom }) {
  const [hover, setHover] = useState(null) // seconds under the mouse, or null
  const { transcript, pauses = [] } = result
  const pace = useMemo(() => paceOverTime(transcript.words), [transcript])
  const eyes = useMemo(() => eyeContactOverTime(vision), [vision])
  const fillers = transcript.words.filter((word) => word.filler)

  const length = Math.max(duration ?? 0, transcript.words.at(-1)?.end ?? 0, pauses.at(-1)?.end ?? 0, 1)
  const left = (seconds) => `${Math.min(100, (seconds / length) * 100)}%`
  const paceTop = Math.max(PACE_TOP, ...pace.map((point) => point.wpm))

  const shown = hover ?? time
  const near = pace.length > 0 && pace.reduce((a, b) => (Math.abs(b.t - shown) < Math.abs(a.t - shown) ? b : a))
  const eye = eyes.find((stretch) => shown >= stretch.start && shown < stretch.end)
  const readout = [
    formatTime(shown),
    near && Math.abs(near.t - shown) <= 1 && `${near.wpm} words per minute`,
    pauses.some((pause) => shown >= pause.start && shown <= pause.end) && 'long pause',
    eye && LOOKING[eye.looking],
  ].filter(Boolean)

  // The tracks start after the 6.5rem label column.
  const secondsAt = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.min(length, Math.max(0, ((event.clientX - box.left) / box.width) * length))
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-sm font-medium text-slate-900">Your answer over time</h3>
        <p className="text-sm tabular-nums text-slate-600">{readout.join(' · ')}</p>
      </div>

      <div className="relative">
        {pace.length > 0 && (
          <Row label="Speed" height="h-20">
            {[0, 100, 200].map((wpm) => (
              <span key={wpm} className="absolute inset-x-0 border-t border-slate-200" style={{ bottom: `${(wpm / paceTop) * 100}%` }}>
                {wpm > 0 && <span className="absolute left-0 top-0.5 text-xs leading-none text-slate-500">{wpm}</span>}
              </span>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
              <polyline
                points={pace.map(({ t, wpm }) => `${(t / length) * 100},${100 - (wpm / paceTop) * 100}`).join(' ')}
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </Row>
        )}
        <Row label="Fillers" height="h-8">
          <span className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
          {!fillers.length && <None />}
        </Row>
        <Row label="Long pauses" height="h-8">
          <span className="absolute inset-x-0 top-1/2 border-t border-slate-200" />
          {!pauses.length && <None />}
          {pauses.map((pause) => (
            <span
              key={pause.start}
              className="absolute top-1/2 h-3 -translate-y-1/2 rounded bg-slate-600"
              style={{ left: left(pause.start), width: left(pause.end - pause.start) }}
            />
          ))}
        </Row>
        {eyes.length > 0 && (
          <Row label="Eye contact" height="h-8">
            {eyes.map((stretch) => (
              <span
                key={stretch.start}
                className={`absolute top-1/2 h-3 -translate-y-1/2 rounded-sm ${EYE_COLOURS[stretch.looking]}`}
                style={{ left: left(stretch.start), width: `calc(${left(stretch.end - stretch.start)} - 2px)` }}
              />
            ))}
          </Row>
        )}
        <Row label="" height="h-5">
          {ticks(length).map((second) => (
            <span
              key={second}
              className={`absolute text-xs tabular-nums text-slate-500 ${second === 0 ? '' : '-translate-x-1/2'}`}
              style={{ left: left(second) }}
            >
              {formatTime(second)}
            </span>
          ))}
        </Row>

        {/* Covers all rows, so a click and the vertical line work everywhere. */}
        <div
          className="absolute inset-y-0 left-[6.5rem] right-0 cursor-pointer"
          onPointerMove={(event) => setHover(secondsAt(event))}
          onPointerLeave={() => setHover(null)}
          onClick={(event) => playFrom(secondsAt(event))}
        >
          <span className="pointer-events-none absolute bottom-5 top-0 w-0.5 bg-slate-900" style={{ left: left(time) }} />
          {hover != null && (
            <span className="pointer-events-none absolute bottom-5 top-0 w-px bg-slate-400" style={{ left: left(hover) }} />
          )}
          {fillers.map((word) => (
            <button
              key={word.start}
              type="button"
              aria-label={`Listen to "${word.w}" at ${formatTime(word.start)}`}
              title={`"${word.w}" at ${formatTime(word.start)}`}
              onClick={(event) => {
                event.stopPropagation()
                playFrom(word.start - LEAD_IN_S)
              }}
              className={`absolute flex h-6 w-6 -translate-x-1/2 items-center justify-center ${pace.length ? 'top-[5.25rem]' : 'top-1'}`}
              style={{ left: left(word.start) }}
            >
              <span className="h-3 w-3 rounded-full bg-amber-600 ring-2 ring-white" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>Click anywhere to listen from there.</span>
        {[...new Set(eyes.map((stretch) => stretch.looking))].map((looking) => (
          <span key={looking} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-4 rounded-sm ${EYE_COLOURS[looking]}`} aria-hidden />
            {LOOKING[looking]}
          </span>
        ))}
      </div>

      <details className="text-sm text-slate-600">
        <summary className="cursor-pointer">Show as a list</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {fillers.length > 0 && <li>Fillers: {fillers.map((word) => `"${word.w}" at ${formatTime(word.start)}`).join(', ')}</li>}
          {pauses.length > 0 && (
            <li>Long pauses: {pauses.map((pause) => `${formatTime(pause.start)} to ${formatTime(pause.end)}`).join(', ')}</li>
          )}
          {pace.length > 0 && (
            <li>
              Speed in words per minute:{' '}
              {pace.filter((_, i) => i % 10 === 0).map(({ t, wpm }) => `${wpm} at ${formatTime(t)}`).join(', ')}
            </li>
          )}
          {eyes.length > 0 && (
            <li>Eye contact: {eyes.map(({ start, looking }) => `${LOOKING[looking]} from ${formatTime(start)}`).join(', ')}</li>
          )}
          {!fillers.length && !pauses.length && !pace.length && !eyes.length && <li>No marks in this answer.</li>}
        </ul>
      </details>
    </div>
  )
}

function None() {
  return <span className="absolute left-0 top-1/2 -translate-y-1/2 bg-white pr-2 text-xs text-slate-500">None found</span>
}
