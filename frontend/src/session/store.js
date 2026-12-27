// Holds the current session, so answers keep being analysed while the user moves between pages.
// Everything is in memory only: refreshing or closing the tab clears it.
import { useSyncExternalStore } from 'react'
import { analyzeAnswer } from '../api/client.js'

// { role, scoreContent, timeLimit, answers }. Each answer is the latest try at a question:
// { question, status: 'skipped' | 'waiting' | 'done' | 'failed' | 'unreadable', url, blob, vision, result, tries, first }
// first is { url, result } of the first try that was analysed, once there is a newer one.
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
  const { scoreContent, answers } = session
  const { question, blob, vision } = answers[index]
  const role = { ...session.role, questions: [question] } // a follow-up is not in the list of the role
  // False once the user started a new session or answered this question again.
  const isCurrent = () => !signal.aborted && session.answers[index].blob === blob
  queue = queue.then(async () => {
    if (!isCurrent()) return
    try {
      const result = await analyzeAnswer({ audio: blob, questionId: question.id, role, scoreContent, vision, signal })
      if (isCurrent()) updateAnswer(index, { status: 'done', result })
    } catch (error) {
      if (isCurrent()) updateAnswer(index, { status: error.badRecording ? 'unreadable' : 'failed' })
    }
  })
}

// Starts a new session and drops the previous one.
export function startSession(role, scoreContent, timeLimit) {
  controller.abort()
  controller = new AbortController()
  session?.answers.flatMap(({ url, first }) => [url, first?.url]).forEach((url) => url && URL.revokeObjectURL(url))
  update({ role, scoreContent, timeLimit, answers: [] })
}

export function addAnswer(question, blob, vision) {
  const answer = { question, status: 'waiting', blob, vision, url: URL.createObjectURL(blob), tries: 1 }
  update({ ...session, answers: [...session.answers, answer] })
  analyze(session.answers.length - 1)
}

// Replaces the answer to a question with a new try, and keeps the first one to compare with.
export function redoAnswer(index, blob, vision) {
  const { status, url, result, tries = 0, first } = session.answers[index]
  const keepAsFirst = !first && status === 'done' && result.transcript.words.length > 0
  if (url && !keepAsFirst) URL.revokeObjectURL(url)
  updateAnswer(index, {
    status: 'waiting',
    blob,
    vision,
    url: URL.createObjectURL(blob),
    result: undefined,
    tries: tries + 1,
    first: keepAsFirst ? { url, result } : first,
  })
  analyze(index)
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
