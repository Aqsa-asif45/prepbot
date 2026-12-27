// Run with: npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { pickQuestions } from './pickQuestions.js'

const make = (kind, count) => Array.from({ length: count }, (_, i) => ({ id: `${kind}-${i}`, kind, text: `${kind} ${i}` }))
const BANK = [...make('knowledge', 20), ...make('situation', 10), ...make('opening', 6), ...make('behaviour', 24)]
const FRESH = [{ id: 'fresh-a', kind: 'knowledge' }, { id: 'fresh-b', kind: 'knowledge' }]
const kinds = (questions) => questions.map((question) => question.kind)

test('questions follow the order of an interview, without repeats', () => {
  for (let i = 0; i < 200; i += 1) {
    assert.deepEqual(kinds(pickQuestions(BANK, 5)), ['opening', 'knowledge', 'knowledge', 'situation', 'behaviour'])
    const seven = pickQuestions(BANK, 7)
    assert.equal(new Set(seven.map((question) => question.id)).size, 7)
    assert.deepEqual(kinds(pickQuestions(BANK, 3)).slice(0, 2), ['opening', 'knowledge'])
  }
})

test('every knowledge question is asked once before one comes back', () => {
  let seen = []
  const asked = []
  for (let i = 0; i < 10; i += 1) {
    const ids = pickQuestions(BANK, 5, { seen }).map((question) => question.id)
    asked.push(...ids.filter((id) => id.startsWith('knowledge')))
    seen = [...seen.filter((id) => !ids.includes(id)), ...ids]
  }
  assert.equal(new Set(asked).size, 20)
})

test('when all were asked, the oldest comes back first', () => {
  const openings = make('opening', 3)
  const seen = ['opening-2', 'opening-0', 'opening-1']
  assert.equal(pickQuestions([...openings, ...make('knowledge', 5), ...make('situation', 5), ...make('behaviour', 5)], 3, { seen })[0].id, 'opening-2')
})

test('new AI questions replace knowledge questions, but never all of them', () => {
  const five = pickQuestions(BANK, 5, { fresh: FRESH }).map((question) => question.id)
  assert.equal(five.filter((id) => id.startsWith('fresh')).length, 1)
  const seven = pickQuestions(BANK, 7, { fresh: FRESH }).map((question) => question.id)
  assert.deepEqual(seven.slice(2, 4), ['fresh-a', 'fresh-b'])
  assert.equal(pickQuestions(BANK, 7, { fresh: [] }).length, 7)
  const three = (value) => pickQuestions(BANK, 3, { fresh: FRESH.slice(0, 1), random: () => value })[1].id
  assert.equal(three(0.1), 'fresh-a')
  assert.match(three(0.9), /^knowledge/)
})

test('a small custom role still fills the session', () => {
  const custom = [...make('knowledge', 3), ...make('situation', 2), ...make('opening', 6), ...make('behaviour', 24)]
  assert.equal(pickQuestions(custom, 7).length, 7)
  assert.equal(pickQuestions(make('knowledge', 5), 5).length, 5)
})
