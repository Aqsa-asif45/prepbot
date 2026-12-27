// Run with: npm test
import assert from 'node:assert/strict'
import test from 'node:test'
import { moveOn, skipped } from './interviewer.js'

const first = () => 0

test('the reaction of the AI comes before the next question', () => {
  assert.equal(moveOn('You moved the button.', { kind: 'situation' }, first), 'You moved the button. Now imagine this at work.')
})

test('without the AI the interviewer still says thank you', () => {
  assert.equal(moveOn('', { kind: 'knowledge' }, first), 'Thank you. Here is my next question.')
  assert.equal(moveOn('', null, first), 'Thank you.')
})

test('a skipped question is fine, and unknown kinds still work', () => {
  assert.equal(skipped({ kind: 'opening' }, first), 'No problem. Here is my next question.')
  assert.equal(skipped(null, first), 'No problem.')
})
