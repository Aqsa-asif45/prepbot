// Holds the current session, so answers keep being analysed while the user moves between pages.
// Everything is in memory only: refreshing or closing the tab clears it.
import { useSyncExternalStore } from 'react'
import { analyzeAnswer } from '../api/client.js'

// { role, scoreContent, answers }. Each answer is
// { question, status: 'skipped' | 'waiting' | 'done' | 'failed' | 'unreadable', url, blob, vision, result }
let session = null
let controller = new AbortController()
let queue = Promise.resolve()
const listeners = new Set()

function update(next) {
  session = next
  listeners.forEach((listener) => listener())
}

function updateAnswer(index, change) {
  update({ ...session, answers: session.answers.map((answer, i) => (i === index ? { ...answer, ...change } : answer)) })
}

// Answers go one at a time, because the backend can only analyse one at a time.
function analyze(index) {
  const { signal } = controller
  const { role, scoreContent, answers } = session
  const { question, blob, vision } = answers[index]
  queue = queue.then(async () => {
    if (signal.aborted) return
    try {
      const result = await analyzeAnswer({ audio: blob, questionId: question.id, role, scoreContent, vision, signal })
      if (!signal.aborted) updateAnswer(index, { status: 'done', result })
    } catch (error) {
      if (!signal.aborted) updateAnswer(index, { status: error.badRecording ? 'unreadable' : 'failed' })
    }
  })
}

// Starts a new session and drops the previous one.
export function startSession(role, scoreContent) {
  controller.abort()
  controller = new AbortController()
  session?.answers.forEach((answer) => answer.url && URL.revokeObjectURL(answer.url))
  update({ role, scoreContent, answers: [] })
}

export function addAnswer(question, blob, vision) {
  const answer = { question, status: 'waiting', blob, vision, url: URL.createObjectURL(blob) }
  update({ ...session, answers: [...session.answers, answer] })
  analyze(session.answers.length - 1)
}

export function skipQuestion(question) {
  update({ ...session, answers: [...session.answers, { question, status: 'skipped' }] })
}

export function retryAnswer(index) {
  updateAnswer(index, { status: 'waiting' })
  analyze(index)
}

export function useSession() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => session,
  )
}
