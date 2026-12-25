import { Link } from 'react-router-dom'
import { EyeContactIcon, FillersIcon, HeadStabilityIcon, PaceIcon, PausesIcon, PitchIcon } from '../components/icons.js'
import { retryAnswer, useSession } from '../session/store.js'

const primaryButton =
  'inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700'

// TODO: guide ranges (FR-22) once the team agrees on them, and charts (FR-21).
const METRICS = [
  { key: 'wpm', label: 'Speaking speed', unit: 'words per minute', Icon: PaceIcon },
  { key: 'fillers_per_min', label: 'Fillers', unit: 'per minute, like "um" and "uh"', Icon: FillersIcon },
  { key: 'long_pauses', label: 'Long pauses', unit: 'over 2 seconds', Icon: PausesIcon },
  { key: 'pitch_variation_st', label: 'Pitch variation', unit: 'semitones; lower is flatter', Icon: PitchIcon },
]
// Shown only when the camera was measured (FR-09).
const VISION_METRICS = [
  { key: 'eye_contact_pct', label: 'Eye contact', unit: '% of the time your face was seen', Icon: EyeContactIcon },
  { key: 'head_stability', label: 'Head stability', unit: 'from 0 to 1; higher is steadier', Icon: HeadStabilityIcon },
]

const round = (value) => Math.round(value * 10) / 10

// Averages each metric over the answers that have it (FR-23).
function averageDelivery(results) {
  const average = {}
  for (const { key } of [...METRICS, ...VISION_METRICS]) {
    const values = results.map((result) => result.delivery[key]).filter((value) => value != null)
    average[key] = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
  }
  return average
}

// Results page (FR-20, FR-23).
export default function Results() {
  const session = useSession()
  if (!session?.answers.length) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">No results yet</h1>
        <p className="text-sm text-slate-600">
          Results appear here after a session. They are kept only in this tab, so refreshing it clears them.
        </p>
        <Link to="/setup" className={primaryButton}>
          Start a session
        </Link>
      </section>
    )
  }

  const { role, answers } = session
  const waiting = answers.filter((answer) => answer.status === 'waiting').length
  const measured = answers
    .filter((answer) => answer.status === 'done' && answer.result.transcript.words.length > 0)
    .map((answer) => answer.result)

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900">Your {role.title} results</h1>
        <p role="status" className="text-sm text-slate-600">
          {waiting > 0
            ? `Still analysing ${waiting} ${waiting === 1 ? 'answer' : 'answers'}. This can take about as long as the answer itself.`
            : 'All numbers are estimates to help you practise, not a grade.'}
        </p>
        <p className="text-sm text-slate-600">
          Your results are kept only in this tab. Refreshing or closing it clears them.
        </p>
      </div>

      {measured.length > 1 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Average of {measured.length} answers</h2>
          <Metrics delivery={averageDelivery(measured)} />
          <AverageScores results={measured} />
        </div>
      )}

      <ol className="space-y-6">
        {answers.map((answer, index) => (
          <li key={answer.question.id} className="space-y-4 rounded-lg border border-slate-300 bg-white p-5">
            <h2 className="font-semibold text-slate-900">
              {index + 1}. {answer.question.text}
            </h2>
            <Answer answer={answer} onRetry={() => retryAnswer(index)} />
          </li>
        ))}
      </ol>

      <Link to="/setup" className={primaryButton}>
        Practise again
      </Link>
    </section>
  )
}

function Answer({ answer, onRetry }) {
  const { status, url, result } = answer
  if (status === 'skipped') return <p className="text-sm text-slate-500">Skipped</p>
  return (
    <>
      <audio controls src={url} className="w-full" />
      {status === 'waiting' && <p className="text-sm text-slate-600">Analysing your answer…</p>}
      {status === 'unreadable' && (
        <p role="alert" className="text-sm text-red-700">
          This recording has no readable sound. Check your microphone before the next session.
        </p>
      )}
      {status === 'failed' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-red-700">
            This answer could not be analysed. Check that the backend is running.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      )}
      {status === 'done' && <AnswerResult result={result} question={answer.question} />}
    </>
  )
}

function AnswerResult({ result, question }) {
  const { transcript, delivery, content, errors } = result
  const hasNumbers = Object.values(delivery).some((value) => value != null)
  return (
    <>
      {errors.map((error) => (
        <p key={error} className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {error}
        </p>
      ))}
      {!content.on_topic && <OffTopic keyPoints={question.key_points} />}
      {hasNumbers && <Metrics delivery={delivery} />}
      {transcript.text && (
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-slate-900">What you said</h3>
          <p className="max-w-prose leading-relaxed text-slate-700">
            <Transcript transcript={transcript} />
          </p>
          {delivery.filler_count > 0 && (
            <p className="text-sm text-slate-500">
              Highlighted: {delivery.filler_count} {delivery.filler_count === 1 ? 'filler' : 'fillers'} found. Some may be missed.
            </p>
          )}
        </div>
      )}
      {transcript.text && <Content content={content} />}
    </>
  )
}

function OffTopic({ keyPoints = [] }) {
  return (
    <div className="space-y-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <p className="font-medium">This does not seem to answer the question.</p>
      {keyPoints.length > 0 && (
        <>
          <p>A good answer would talk about:</p>
          <ul className="list-disc space-y-1 pl-5">
            {keyPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Metrics({ delivery }) {
  const shown = [...METRICS, ...VISION_METRICS.filter(({ key }) => delivery[key] != null)]
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
      {shown.map(({ key, label, unit, Icon }) => (
        <div key={key}>
          <dt className="flex items-center gap-2 text-sm text-slate-600">
            <Icon className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden />
            {label}
          </dt>
          <dd className="mt-1">
            {delivery[key] == null ? (
              <span className="text-sm text-slate-500">Not measured</span>
            ) : (
              <>
                <span className="text-2xl font-semibold tabular-nums text-slate-900">{round(delivery[key])}</span>
                <span className="block text-xs text-slate-500">{unit}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// The word list has no punctuation, so fillers are found by walking through the full text in order.
function Transcript({ transcript: { text, words } }) {
  const parts = []
  let shown = 0
  let position = 0
  for (const word of words) {
    const start = text.indexOf(word.w, position)
    if (start === -1) continue
    position = start + word.w.length
    if (word.filler) {
      parts.push(text.slice(shown, start))
      parts.push(
        <mark key={start} className="rounded bg-amber-200 px-0.5 text-slate-900">
          {word.w}
        </mark>,
      )
      shown = position
    }
  }
  return [...parts, text.slice(shown)]
}

function Scores({ scores }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-700">
      {Object.entries(scores).map(([criterion, score]) => (
        <li key={criterion}>
          <span className="capitalize">{criterion}</span>: <strong>{round(score)}</strong> of 5
        </li>
      ))}
    </ul>
  )
}

function AverageScores({ results }) {
  const scored = results.filter((result) => result.content.status === 'ok').map((result) => result.content.scores)
  if (scored.length < 2) return null
  const averages = Object.fromEntries(
    Object.keys(scored[0]).map((name) => [name, scored.reduce((sum, scores) => sum + scores[name], 0) / scored.length]),
  )
  return <Scores scores={averages} />
}

function Content({ content }) {
  if (content.status !== 'ok') {
    return (
      <p className="text-sm text-slate-500">
        {content.status === 'skipped'
          ? 'What you said was not scored.'
          : 'A content score is unavailable for this answer.'}
      </p>
    )
  }
  return (
    <div className="space-y-2 text-sm">
      <h3 className="font-medium text-slate-900">What you said, scored by AI</h3>
      <Scores scores={content.scores} />
      <p className="text-slate-500">AI can be wrong. Use this as a hint, not a grade.</p>
      {content.comments.map(({ criterion, comment, evidence }) => (
        <p key={criterion + comment} className="text-slate-700">
          <span className="font-medium capitalize">{criterion}:</span> {comment}{' '}
          <q className="text-slate-500">{evidence}</q>
        </p>
      ))}
    </div>
  )
}
