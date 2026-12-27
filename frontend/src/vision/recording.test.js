// Run with: npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { INSTRUCTIONS, countLabels, fileName, isPersonCode, makeFrame, shuffle } from './recording.js'

test('there are 3 camera, 3 screen and 4 away instructions', () => {
  assert.deepEqual(countLabels(INSTRUCTIONS), { camera: 3, screen: 3, away: 4 })
})

test('shuffle keeps every instruction once', () => {
  const ids = (list) => list.map((item) => item.id).sort()
  assert.deepEqual(ids(shuffle(INSTRUCTIONS)), ids(INSTRUCTIONS))
})

test('only a code like p01 is accepted, so no names get saved', () => {
  assert.ok(isPersonCode('p01'))
  for (const bad of ['', 'Ali', 'p1', 'p001', 'p01 Ali']) assert.ok(!isPersonCode(bad), bad)
})

test('file name and frame row', () => {
  assert.equal(fileName({ person: 'p01', round: 1 }), 'p01_round1.json')
  const face = { yaw: 1, pitch: 2, roll: 3, gaze: [4, 5], iris: [], openness: [] }
  assert.deepEqual(makeFrame(1.23456, INSTRUCTIONS[0], face), { t: 1.235, instruction: 'camera', label: 'camera', ...face })
})
