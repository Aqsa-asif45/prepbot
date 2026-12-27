import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { generateRole, getFreshQuestions, getPresets } from '../api/client.js'
import { SEEN_FRESH, loadSeen, pickQuestions, saveSeen } from '../session/pickQuestions.js'

const MAX_JOB_DESCRIPTION = 4000
const MAX_TITLE = 120
const QUESTION_COUNTS = [3, 5, 7]
const TIME_LIMITS = [60, 90, 120]
const CUSTOM = 'custom'

const cardClass =
  'flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm focus-within:ring-2 focus-within:ring-indigo-500'

function OptionGroup({ legend, name, options, value, onChange, unit }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-slate-900">{legend}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <label
            key={option}
            className={`cursor-pointer rounded-md border px-4 py-2 text-sm focus-within:ring-2 focus-within:ring-indigo-500 ${
              value === option ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-700' : 'border-slate-300 bg-white'
            }`}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {option}
            {unit}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// Setup page (FR-01, FR-02, FR-04). Passes { role, timeLimit, scoreContent, usedFallback } to the Session page as router state.
export default function Setup() {
  const navigate = useNavigate()
  const [presets, setPresets] = useState(null) // null while loading
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [choice, setChoice] = useState('') // a preset's role_id, or CUSTOM
  const [title, setTitle] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [questionCount, setQuestionCount] = useState(3)
  const [timeLimit, setTimeLimit] = useState(90)
  const [scoreContent, setScoreContent] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let ignore = false
    getPresets()
      .then((roles) => {
        if (!ignore) setPresets(roles)
      })
      .catch(() => {
        if (!ignore) setLoadFailed(true)
      })
    return () => {
      ignore = true
    }
  }, [attempt])

  function retry() {
    setLoadFailed(false)
    setAttempt((n) => n + 1)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    let role = presets?.find((preset) => preset.role_id === choice)

    if (choice === CUSTOM) {
      const cleanTitle = title.trim()
      const cleanDescription = jobDescription.trim()
      if (!cleanTitle && !cleanDescription) {
        setError('Type a role title or paste a job description.')
        return
      }
      setStarting(true)
      try {
        role = await generateRole(cleanTitle || 'Role from job description', cleanDescription)
      } catch {
        setError('Could not make questions for this role right now. Try again, or pick one of the ready-made roles.')
        setStarting(false)
        return
      }
    }

    if (!role) {
      setError('Choose a role first.')
      return
    }
    // New questions from the AI, only if the user allows AI in this session.
    let fresh = []
    if (role.source === 'preset' && scoreContent) {
      setStarting(true)
      fresh = await getFreshQuestions(role.role_id, questionCount === 7 ? 2 : 1, loadSeen(SEEN_FRESH))
    }
    const seen = loadSeen()
    const questions = pickQuestions(role.questions, questionCount, { seen, fresh })
    saveSeen(questions)
    navigate('/session', {
      state: {
        role: { ...role, questions },
        timeLimit,
        scoreContent,
        // The backend sends the closest preset when the AI is unavailable (FR-03).
        usedFallback: choice === CUSTOM && role.source === 'preset',
      },
    })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-3xl space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-900">Set up your session</h1>
        <p className="text-sm text-slate-600">Choose a role, then how many questions you want and how long you get for each.</p>
      </div>

      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-medium text-slate-900">Role</legend>

        {loadFailed && (
          <p role="alert" className="text-sm text-red-700">
            Could not load the ready-made roles. The server may still be starting.{' '}
            <button type="button" onClick={retry} className="font-medium underline">
              Try again
            </button>
          </p>
        )}
        {!presets && !loadFailed && <p className="text-sm text-slate-500">Loading roles…</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          {[...(presets ?? []), { role_id: CUSTOM, title: 'My own role' }].map((option) => (
            <label
              key={option.role_id}
              className={`${cardClass} ${choice === option.role_id ? 'border-indigo-600 bg-indigo-50' : 'border-slate-300 bg-white'}`}
            >
              <input
                type="radio"
                name="role"
                className="mt-0.5 accent-indigo-600"
                checked={choice === option.role_id}
                onChange={() => {
                  setChoice(option.role_id)
                  setError('')
                }}
              />
              <span>
                <span className="block font-medium text-slate-900">{option.title}</span>
                <span className="text-slate-500">
                  {option.role_id === CUSTOM ? 'Type a title or paste a job description' : 'Different questions every time'}
                </span>
              </span>
            </label>
          ))}
        </div>

        {choice === CUSTOM && (
          <div className="space-y-4 pt-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-900">Role title</span>
              <input
                type="text"
                value={title}
                maxLength={MAX_TITLE}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="For example, Supply Chain Analyst"
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-900">Job description</span>
              <textarea
                rows={6}
                value={jobDescription}
                maxLength={MAX_JOB_DESCRIPTION}
                onChange={(event) => setJobDescription(event.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
              />
              <span className="text-slate-500">
                {jobDescription.length} of {MAX_JOB_DESCRIPTION} characters
              </span>
            </label>
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-8">
        <OptionGroup
          legend="Number of questions"
          name="questionCount"
          options={QUESTION_COUNTS}
          value={questionCount}
          onChange={setQuestionCount}
        />
        <OptionGroup
          legend="Time for each answer"
          name="timeLimit"
          options={TIME_LIMITS}
          value={timeLimit}
          onChange={setTimeLimit}
          unit=" s"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={scoreContent}
          onChange={(event) => setScoreContent(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600"
        />
        <span>
          <span className="block font-medium text-slate-900">Use AI for the conversation and the scores</span>
          <span className="text-slate-600">
            Sends the text of your answers to Groq or Google Gemini, so the interviewer can reply and ask follow-ups. Without
            it, you get only the planned questions and your voice numbers.
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={starting}
        className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {starting ? 'Making your questions…' : 'Continue'}
      </button>
    </form>
  )
}
