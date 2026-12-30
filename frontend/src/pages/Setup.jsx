import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { generateRole, getFreshQuestions, getPresets } from '../api/client.js'
import {
  BusinessIcon,
  DataIcon,
  DesignIcon,
  FinanceIcon,
  MarketingIcon,
  OwnRoleIcon,
  PeopleIcon,
  ProjectIcon,
  SalesIcon,
  SelectedIcon,
  SoftwareIcon,
  SupportIcon,
} from '../components/icons.js'
import InterviewPlan from '../components/InterviewPlan.jsx'
import { choice as choiceClass, field, primaryButton } from '../components/styles.js'
import { SEEN_FRESH, loadSeen, pickQuestions, saveSeen } from '../session/pickQuestions.js'

const MAX_JOB_DESCRIPTION = 4000
const MAX_TITLE = 120
const QUESTION_COUNTS = [3, 5, 7]
const TIME_LIMITS = [60, 90, 120]
const CUSTOM = 'custom'

// A role without a picture here gets the briefcase.
const ROLE_ICONS = {
  [CUSTOM]: OwnRoleIcon,
  'preset-software-engineering': SoftwareIcon,
  'preset-data-analyst': DataIcon,
  'preset-ui-ux-design': DesignIcon,
  'preset-business': BusinessIcon,
  'preset-project-management': ProjectIcon,
  'preset-marketing': MarketingIcon,
  'preset-sales': SalesIcon,
  'preset-customer-support': SupportIcon,
  'preset-human-resources': PeopleIcon,
  'preset-accounting-finance': FinanceIcon,
}

function OptionGroup({ legend, name, options, value, onChange, unit }) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">{legend}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <label
            key={option}
            className={`${choiceClass(value === option)} px-5 py-3 font-medium`}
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
    <form onSubmit={handleSubmit} noValidate className="space-y-10">
      <div>
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Set up your session</h1>
        <p className="mt-3 max-w-xl text-lg text-mist">
          Choose a role, then how many questions you want and how long you get for each. The questions change every time.
        </p>
      </div>

      <fieldset>
        <legend className="mb-3 text-lg font-semibold">Role</legend>

        {loadFailed && (
          <p role="alert" className="mb-3 text-alert">
            Could not load the ready-made roles. The server may still be starting.{' '}
            <button type="button" onClick={retry} className="font-semibold underline underline-offset-4">
              Try again
            </button>
          </p>
        )}
        {!presets && !loadFailed && <p className="mb-3 text-mist">Loading roles…</p>}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...(presets ?? []), { role_id: CUSTOM, title: 'My own role' }].map((option) => {
            const Icon = ROLE_ICONS[option.role_id] ?? BusinessIcon
            const selected = choice === option.role_id
            return (
              <label
                key={option.role_id}
                className={`${choiceClass(selected)} flex items-center gap-4 p-4 ${
                  option.role_id === CUSTOM ? 'sm:col-span-2' : ''
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  className="sr-only"
                  checked={selected}
                  onChange={() => {
                    setChoice(option.role_id)
                    setError('')
                  }}
                />
                <span
                  aria-hidden
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl transition-colors ${
                    selected ? 'bg-glow text-bark' : 'bg-room text-glow'
                  }`}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{option.title}</span>
                  {option.role_id === CUSTOM && (
                    <span className="text-mist">Type a title or paste a job description</span>
                  )}
                </span>
                {selected && <SelectedIcon aria-hidden className="h-5 w-5 shrink-0 text-glow" />}
              </label>
            )
          })}
        </div>

        {choice === CUSTOM && (
          <div className="max-w-3xl space-y-5 pt-6">
            <label className="block">
              <span className="font-semibold">Role title</span>
              <input
                type="text"
                value={title}
                maxLength={MAX_TITLE}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="For example, Supply Chain Analyst"
                className={field}
              />
            </label>
            <label className="block">
              <span className="font-semibold">Job description</span>
              <textarea
                rows={6}
                value={jobDescription}
                maxLength={MAX_JOB_DESCRIPTION}
                onChange={(event) => setJobDescription(event.target.value)}
                className={field}
              />
              <span className="mt-2 block text-sm text-mist">
                {jobDescription.length} of {MAX_JOB_DESCRIPTION} characters
              </span>
            </label>
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-x-12 gap-y-8">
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

      <InterviewPlan count={questionCount} timeLimit={timeLimit} followUps={scoreContent} />

      <label className={`${choiceClass(scoreContent)} flex max-w-3xl items-start gap-4 p-5`}>
        <input
          type="checkbox"
          checked={scoreContent}
          onChange={(event) => setScoreContent(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-glow"
        />
        <span>
          <span className="block font-semibold">Use AI for the conversation and the scores</span>
          <span className="mt-0.5 block text-mist">
            Sends the text of your answers to Groq or Google Gemini, so the interviewer can reply and ask follow-ups. Without
            it, you get only the planned questions and your voice numbers.
          </span>
        </span>
      </label>

      <div>
        {error && (
          <p role="alert" className="mb-4 font-medium text-alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={starting} className={primaryButton}>
          {starting ? 'Making your questions…' : 'Continue'}
        </button>
      </div>
    </form>
  )
}
