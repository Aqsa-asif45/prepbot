// Turns one AnswerResult and its eye contact frames into what the Results page draws over time.

const PACE_WINDOW_S = 10
const PACE_STEP_S = 1
const EYE_BIN_S = 0.5 // long enough that one blink does not break a stretch of eye contact

// Speaking speed around each moment, as { t, wpm }. Fillers are left out, as in the average (FR-12).
// Empty for answers too short to show a change.
export function paceOverTime(words) {
  if (!words.length) return []
  const from = words[0].start + PACE_WINDOW_S / 2
  const to = words[words.length - 1].end - PACE_WINDOW_S / 2
  if (to - from < PACE_STEP_S * 3) return []
  const middles = words.filter((word) => !word.filler).map((word) => (word.start + word.end) / 2)
  const points = []
  for (let t = from; t <= to; t += PACE_STEP_S) {
    const count = middles.filter((middle) => Math.abs(middle - t) <= PACE_WINDOW_S / 2).length
    points.push({ t, wpm: Math.round((count * 60) / PACE_WINDOW_S) })
  }
  return points
}

// Stretches of { start, end, looking }, where looking is camera | elsewhere | unseen.
// Empty when the camera was off or the calibration was skipped.
export function eyeContactOverTime(vision) {
  if (!vision?.calibration) return []
  const bins = []
  for (const { t, gaze } of vision.frames) {
    const bin = (bins[Math.floor(t / EYE_BIN_S)] ??= { camera: 0, elsewhere: 0, unseen: 0 })
    bin[gaze === 'camera' ? 'camera' : gaze === 'untracked' ? 'unseen' : 'elsewhere'] += 1
  }
  const stretches = []
  for (let i = 0; i < bins.length; i += 1) {
    const bin = bins[i] ?? { camera: 0, elsewhere: 0, unseen: 1 }
    const looking = Object.keys(bin).reduce((best, key) => (bin[key] > bin[best] ? key : best))
    const last = stretches[stretches.length - 1]
    const end = Math.min((i + 1) * EYE_BIN_S, vision.duration_s)
    if (last?.looking === looking) last.end = end
    else stretches.push({ start: i * EYE_BIN_S, end, looking })
  }
  return stretches
}

// When each number becomes worth mentioning. First guesses, kept loose on purpose.
// TODO: the team should agree on these together with the guide ranges (FR-22).
export const LIMITS = { fillersPerMin: 6, longPauses: 1, eyeContactPct: 50, slowWpm: 90, fastWpm: 180 }

const times = (count) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`)

// The one thing to work on first in this answer: { title, text, at, weight }, or null if nothing stands out.
// `at` is where to listen, in seconds, or null. What was said comes before how it was said.
export function findFocus({ content, delivery, transcript, pauses = [] }, vision) {
  if (!transcript.words.length) return null
  if (content.status === 'ok' && !content.on_topic) {
    return { title: 'Answer the question', text: 'Your answer was about something else.', at: null, weight: 100 }
  }
  if (content.status === 'ok') {
    const [criterion, score] = Object.entries(content.scores).reduce((low, entry) => (entry[1] < low[1] ? entry : low))
    if (score <= 2) {
      const comment = content.comments.find((item) => item.criterion === criterion)?.comment
      return {
        title: criterion[0].toUpperCase() + criterion.slice(1),
        text: comment ?? `The AI gave this ${score} of 5.`,
        at: null,
        weight: 50 - score,
      }
    }
  }

  const found = []
  const { fillers_per_min: fillers, eye_contact_pct: eyeContact, wpm } = delivery
  if (fillers >= LIMITS.fillersPerMin) {
    found.push({
      title: 'Fillers',
      text: `You said fillers like "um" ${times(delivery.filler_count)}. Try a short silence instead.`,
      at: transcript.words.find((word) => word.filler)?.start ?? null,
      weight: fillers / LIMITS.fillersPerMin,
    })
  }
  if (pauses.length >= LIMITS.longPauses) {
    const longest = pauses.reduce((best, pause) => (pause.end - pause.start > best.end - best.start ? pause : best))
    found.push({
      title: 'Long pauses',
      text: `You stopped for more than 2 seconds ${times(pauses.length)}. Plan your first and last sentence before you start.`,
      at: longest.start,
      weight: pauses.length / LIMITS.longPauses,
    })
  }
  if (eyeContact != null && eyeContact < LIMITS.eyeContactPct) {
    const away = eyeContactOverTime(vision).filter((stretch) => stretch.looking === 'elsewhere')
    found.push({
      title: 'Eye contact',
      text: `You looked at the camera ${Math.round(eyeContact)}% of the time. Look at it when you make your main point.`,
      at: away.length ? away.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a)).start : null,
      weight: LIMITS.eyeContactPct / Math.max(eyeContact, 10),
    })
  }
  if (wpm > LIMITS.fastWpm) {
    found.push({ title: 'Speaking speed', text: 'You spoke very fast. Slow down at your main points.', at: null, weight: wpm / LIMITS.fastWpm })
  } else if (wpm != null && wpm < LIMITS.slowWpm) {
    found.push({ title: 'Speaking speed', text: 'You spoke slowly. Practise the answer once or twice so the words come faster.', at: null, weight: LIMITS.slowWpm / Math.max(wpm, 1) })
  }
  return found.sort((a, b) => b.weight - a.weight)[0] ?? null
}

export function formatTime(seconds) {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

// What to compare between two tries. `better` is the direction that is clearly good, or null where neither is.
// `least` is the smallest change worth mentioning: anything less can be chance.
const COMPARED = [
  { key: 'fillers_per_min', label: 'Fillers per minute', better: 'lower', least: 1 },
  { key: 'long_pauses', label: 'Long pauses', better: 'lower', least: 1 },
  { key: 'eye_contact_pct', label: 'Eye contact %', better: 'higher', least: 5 },
  { key: 'wpm', label: 'Words per minute', better: null },
]

// The same recording, scored 3 times, got 5, 4 and 4 for accuracy. So 1 point is not a real change.
const SCORE_LEAST = 2

// Rows of { label, before, after, change }, where change is better | worse | same, or null if there is no clear good direction.
// Numbers that are missing in one of the tries are left out. Empty if one try has no speech.
export function compareTries(first, latest) {
  if (!first.transcript.words.length || !latest.transcript.words.length) return []
  const row = (label, before, after, better, least) => {
    if (before == null || after == null) return []
    const gain = better === 'lower' ? before - after : after - before
    const change = !better ? null : Math.abs(gain) < least ? 'same' : gain > 0 ? 'better' : 'worse'
    return [{ label, before, after, change }]
  }
  const bothScored = first.content.status === 'ok' && latest.content.status === 'ok'
  return [
    ...(bothScored ? Object.keys(first.content.scores) : []).flatMap((name) =>
      row(`${name[0].toUpperCase()}${name.slice(1)} (of 5)`, first.content.scores[name], latest.content.scores[name], 'higher', SCORE_LEAST),
    ),
    ...COMPARED.flatMap(({ key, label, better, least }) => row(label, first.delivery[key], latest.delivery[key], better, least)),
    // Shows when one try is much shorter, which makes the other numbers less comparable.
    ...row('Words said', first.transcript.words.length, latest.transcript.words.length, null),
  ]
}

// Numbers for the answers of a session. A follow-up belongs to the question before it: 1, 1 follow-up, 2.
export function labelAnswers(answers) {
  let number = 0
  return answers.map(({ question }) => (question.kind === 'follow_up' ? `${number} follow-up` : String((number += 1))))
}
