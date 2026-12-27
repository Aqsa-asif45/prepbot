// Run with: npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { compareTries, labelAnswers, eyeContactOverTime, findFocus, formatTime, paceOverTime } from './analysis.js'

const speech = (seconds, perSecond, start = 0) =>
  Array.from({ length: seconds * perSecond }, (_, i) => ({ w: 'a', start: start + i / perSecond, end: start + (i + 1) / perSecond, filler: false }))

const answer = (changes = {}) => ({
  transcript: { text: 'a', words: speech(20, 2) },
  delivery: { wpm: 120, fillers_per_min: 0, filler_count: 0, eye_contact_pct: 80 },
  content: { status: 'ok', on_topic: true, scores: { accuracy: 4, clarity: 4 }, comments: [] },
  pauses: [],
  ...changes,
})

test('pace shows where the speaker sped up', () => {
  const points = paceOverTime([...speech(20, 1), ...speech(20, 3, 20)])
  assert.equal(points[0].wpm, 60)
  assert.equal(points.at(-1).wpm, 180)
})

test('pace leaves fillers out, and is empty for a short answer', () => {
  const words = speech(20, 2).map((word, i) => ({ ...word, filler: i % 2 === 0 }))
  assert.equal(paceOverTime(words)[3].wpm, 60)
  assert.deepEqual(paceOverTime(speech(8, 2)), [])
  assert.deepEqual(paceOverTime([]), [])
})

test('eye contact joins frames into stretches and ignores a blink', () => {
  const gaze = (t) => (t >= 1 && t < 1.1 ? 'away' : t < 2 ? 'camera' : t < 3 ? 'screen' : 'untracked')
  const frames = Array.from({ length: 40 }, (_, i) => ({ t: i / 10, gaze: gaze(i / 10) }))
  const vision = { calibration: {}, duration_s: 4, frames }
  assert.deepEqual(eyeContactOverTime(vision), [
    { start: 0, end: 2, looking: 'camera' },
    { start: 2, end: 3, looking: 'elsewhere' },
    { start: 3, end: 4, looking: 'unseen' },
  ])
  assert.deepEqual(eyeContactOverTime({ ...vision, calibration: null }), [])
  assert.deepEqual(eyeContactOverTime(null), [])
})

test('a good answer has no focus', () => {
  assert.equal(findFocus(answer(), null), null)
})

test('what was said comes before how it was said', () => {
  const pauses = [{ start: 3, end: 6 }]
  const offTopic = { status: 'ok', on_topic: false, scores: { accuracy: 1 }, comments: [] }
  assert.equal(findFocus(answer({ pauses, content: offTopic })).title, 'Answer the question')
  const weak = { status: 'ok', on_topic: true, scores: { accuracy: 4, clarity: 2 }, comments: [{ criterion: 'clarity', comment: 'Use steps.' }] }
  assert.equal(findFocus(answer({ pauses, content: weak })).text, 'Use steps.')
})

test('the focus points at the longest pause, also without AI scores', () => {
  const pauses = [{ start: 3, end: 5.5 }, { start: 9, end: 14 }]
  const focus = findFocus(answer({ pauses, content: { status: 'skipped', on_topic: true, scores: {}, comments: [] } }))
  assert.equal(focus.title, 'Long pauses')
  assert.equal(focus.at, 9)
  assert.match(focus.text, /twice/)
})

test('missing numbers are not a problem to work on', () => {
  const delivery = { wpm: null, fillers_per_min: null, filler_count: 1, eye_contact_pct: null }
  assert.equal(findFocus(answer({ delivery })), null)
})

test('two tries are compared only where the direction is clear', () => {
  const first = answer({ delivery: { wpm: 100, fillers_per_min: 9, long_pauses: 1, eye_contact_pct: 60 } })
  const latest = answer({
    delivery: { wpm: 150, fillers_per_min: 4, long_pauses: 2, eye_contact_pct: 63 },
    content: { ...first.content, scores: { accuracy: 5, clarity: 2 } },
  })
  const changes = Object.fromEntries(compareTries(first, latest).map(({ label, change }) => [label, change]))
  assert.deepEqual(changes, {
    'Accuracy (of 5)': 'same',
    'Clarity (of 5)': 'worse',
    'Fillers per minute': 'better',
    'Long pauses': 'worse',
    'Eye contact %': 'same',
    'Words per minute': null,
    'Words said': null,
  })
})

test('missing numbers and scores are not compared', () => {
  const noCamera = answer({ delivery: { wpm: 100, eye_contact_pct: null }, content: { status: 'skipped', scores: {} } })
  assert.deepEqual(compareTries(noCamera, answer()).map(({ label }) => label), ['Words per minute', 'Words said'])
  const silent = answer({ transcript: { text: '', words: [] } })
  assert.deepEqual(compareTries(answer(), silent), [])
})

test('times', () => {
  assert.equal(formatTime(65.9), '1:05')
})

test('a follow-up shares the number of its question', () => {
  const answers = ['opening', 'follow_up', 'knowledge', 'knowledge', 'follow_up'].map((kind) => ({ question: { kind } }))
  assert.deepEqual(labelAnswers(answers), ['1', '1 follow-up', '2', '3', '3 follow-up'])
})
