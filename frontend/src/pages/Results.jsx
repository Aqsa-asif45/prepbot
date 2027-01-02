import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { EyeContactIcon, FillersIcon, HeadStabilityIcon, PaceIcon, PausesIcon, PitchIcon } from '../components/icons.js'
import { notice, pageTitle, primaryButton, secondaryButton } from '../components/styles.js'
import TryComparison from '../components/TryComparison.jsx'
import AnswerTimeline from '../components/AnswerTimeline.jsx'
import { findFocus, labelAnswers } from '../results/analysis.js'
import { useAnswerPlayer } from '../results/useAnswerPlayer.js'
import { retryAnswer, useSession } from '../session/store.js'

// TODO: guide ranges (FR-22) once the team agrees on them.
const METRICS = [
  { key: 'wpm', label: 'Speaking speed', unit: 'words per minute', Icon: PaceIcon },
  { key: 'fillers_per_min', label: 'Fillers', unit: 'per minute, such as "um" or an extra "like"', Icon: FillersIcon },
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
  const show = useLocation().state?.show // the answer that was just tried again
  useEffect(() => {
    if (show != null) document.getElementById(`answer-${show + 1}`)?.scrollIntoView()
  }, [show])

  if (!session?.answers.length) {
    return (
      <section>
        <h1 className={pageTitle}>No results yet</h1>
        <p className="mt-3 max-w-xl text-lg text-mist">
          Results appear here after a session. They are kept only in this tab, so refreshing it clears them.
        </p>
        <Link to="/setup" className={`mt-8 ${primaryButton}`}>
          Start a session
        </Link>
      </section>
    )
  }

  const { role, answers } = session
  const labels = labelAnswers(answers)
  const waiting = answers.filter((answer) => answer.status === 'waiting').length
  const measured = answers
    .filter((answer) => answer.status === 'done' && answer.result.transcript.words.length > 0)
    .map((answer) => answer.result)

  return (
    <section className="space-y-10">
      <div className="space-y-2">
        <h1 className={`${pageTitle} mb-4`}>Your {role.title} results</h1>
        <p role="status" className="text-lg text-mist">
          {waiting > 0
            ? `Still analysing ${waiting} ${waiting === 1 ? 'answer' : 'answers'}. This can take about as long as the answer itself.`
            : 'All numbers are estimates to help you practise, not a grade.'}
        </p>
        <p className="text-sm text-mist">
          Your results are kept only in this tab. Refreshing or closing it clears them.
        </p>
      </div>

      {waiting === 0 && measured.length > 1 && <SessionFocus answers={answers} />}

      {measured.length > 1 && (
        <div className="space-y-5">
          <h2 className="text-2xl font-semibold">Average of {measured.length} answers</h2>
          <Metrics delivery={averageDelivery(measured)} />
          <AverageScores results={measured} />
        </div>
      )}

      <ol className="space-y-6">
        {answers.map((answer, index) => (
          <li key={answer.question.id} id={`answer-${index + 1}`} className="scroll-mt-4 space-y-7 rounded-3xl bg-panel p-6 md:p-8">
            <h2 className="max-w-4xl text-xl font-semibold leading-snug md:text-2xl">
              {labels[index]}. {answer.question.text}
            </h2>
            <Answer answer={answer} onAnalyseAgain={() => retryAnswer(index)} />
            {['done', 'unreadable', 'skipped'].includes(answer.status) && (
              <Link to="/session" state={{ retry: index }} className={secondaryButton}>
                {answer.status === 'skipped' ? 'Answer this question' : 'Try this question again'}
              </Link>
            )}
          </li>
        ))}
      </ol>

      <Link to="/setup" className={primaryButton}>
        Practise again
      </Link>
    </section>
  )
}

function Answer({ answer, onAnalyseAgain }) {
  const { status, url, result, first, tries } = answer
  const player = useAnswerPlayer()
  if (status === 'skipped') return <p className="text-sm text-mist">Skipped</p>
  return (
    <>
      {first && status === 'done' && <TryComparison first={first} latest={result} />}
      {first && <h3 className="text-sm font-medium text-cream">Your latest try (number {tries})</h3>}
      <audio controls src={url} className="w-full" {...player.audioProps} />
      {status === 'waiting' && <p className="text-sm text-mist">Analysing your answer…</p>}
      {status === 'unreadable' && (
        <p role="alert" className="text-sm text-alert">
          This recording has no readable sound. Check your microphone before the next session.
        </p>
      )}
      {status === 'failed' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-alert">
            This answer could not be analysed. Check that the backend is running.
          </p>
          <button
            type="button"
            onClick={onAnalyseAgain}
            className={secondaryButton}
          >
            Analyse again
          </button>
        </div>
      )}
      {status === 'done' && <AnswerResult result={result} vision={answer.vision} question={answer.question} player={player} />}
    </>
  )
}

function AnswerResult({ result, vision, question, player }) {
  const { transcript, delivery, content, errors } = result
  const focus = findFocus(result, vision)
  const hasNumbers = Object.values(delivery).some((value) => value != null)
  return (
    <>
      {errors.map((error) => (
        <p key={error} className={notice}>
          {error}
        </p>
      ))}
      {!content.on_topic && <OffTopic keyPoints={question.key_points} />}
      {focus && content.on_topic && (
        <Focus focus={focus}>
          {focus.at != null && (
            <button type="button" onClick={() => player.playFrom(focus.at - 1)} className={focusAction}>
              Listen to it
            </button>
          )}
        </Focus>
      )}
      {transcript.words.length > 0 && <AnswerTimeline result={result} vision={vision} {...player} />}
      {hasNumbers && <Metrics delivery={delivery} />}
      {transcript.text && (
        <div className="space-y-1">
          <h3 className="text-lg font-semibold">What you said</h3>
          <p className="max-w-3xl text-lg leading-relaxed text-cream">
            <Transcript transcript={transcript} time={player.time} playFrom={player.playFrom} />
          </p>
          <p className="text-sm text-mist">Click a word to hear it.</p>
          {delivery.filler_count > 0 && (
            <p className="text-sm text-mist">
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
    <div className={`space-y-2 ${notice}`}>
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
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {shown.map(({ key, label, unit, Icon }) => (
        <div key={key} className="rounded-2xl bg-white/5 p-4 md:p-5">
          <dt className="flex items-center gap-2 text-sm text-mist">
            <Icon className="h-5 w-5 shrink-0 text-glow" aria-hidden />
            {label}
          </dt>
          <dd className="mt-1">
            {delivery[key] == null ? (
              <span className="text-sm text-mist">Not measured</span>
            ) : (
              <>
                <span className="text-3xl font-semibold tabular-nums text-cream">{round(delivery[key])}</span>
                <span className="block text-xs text-mist">{unit}</span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

// The word list has no punctuation, so each word is found by walking through the full text in order.
function Transcript({ transcript: { text, words }, time, playFrom }) {
  const parts = []
  let shown = 0
  for (const word of words) {
    const start = text.indexOf(word.w, shown)
    if (start === -1) continue
    parts.push(text.slice(shown, start))
    shown = start + word.w.length
    const playing = time > 0 && time >= word.start && time < word.end
    const Tag = word.filler ? 'mark' : 'span'
    parts.push(
      <Tag
        key={start}
        onClick={() => playFrom(word.start - 0.2)}
        className={`cursor-pointer rounded ${
          playing
            ? 'bg-cream text-bark'
            : word.filler
              ? 'bg-glow text-bark hover:bg-cream'
              : 'hover:bg-white/20'
        }`}
      >
        {word.w}
      </Tag>,
    )
  }
  return [...parts, text.slice(shown)]
}

const focusAction = 'shrink-0 font-semibold underline underline-offset-4 hover:no-underline'

function Focus({ focus, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-2xl bg-glow px-5 py-4 text-bark">
      <p className="max-w-prose">
        <span className="font-semibold">Work on this first: {focus.title}.</span> {focus.text}
      </p>
      {children}
    </div>
  )
}

// The most important point of the whole session.
function SessionFocus({ answers }) {
  const labels = labelAnswers(answers)
  const all = answers.flatMap(({ status, result, vision }, index) => {
    const focus = status === 'done' && findFocus(result, vision)
    return focus ? [{ ...focus, number: index + 1 }] : []
  })
  if (!all.length) {
    return (
      <p className="rounded-2xl bg-glow px-5 py-4 text-bark">
        <span className="font-semibold">Nothing big stands out.</span> Try harder questions or a different role next.
      </p>
    )
  }
  const focus = all.reduce((best, item) => (item.weight > best.weight ? item : best))
  return (
    <Focus focus={focus}>
      <button
        type="button"
        onClick={() => document.getElementById(`answer-${focus.number}`).scrollIntoView()}
        className={focusAction}
      >
        Go to question {labels[focus.number - 1]}
      </button>
    </Focus>
  )
}

function Scores({ scores }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-1 text-cream">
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
      <p className="text-sm text-mist">
        {content.status === 'skipped'
          ? 'What you said was not scored.'
          : 'A content score is unavailable for this answer.'}
      </p>
    )
  }
  return (
    <div className="max-w-3xl space-y-3">
      <h3 className="text-lg font-semibold">What you said, scored by AI</h3>
      <Scores scores={content.scores} />
      <p className="text-mist">AI can be wrong. Use this as a hint, not a grade.</p>
      {content.comments.map(({ criterion, comment, evidence }) => (
        <p key={criterion + comment} className="text-cream">
          <span className="font-medium capitalize">{criterion}:</span> {comment}{' '}
          <q className="text-mist">{evidence}</q>
        </p>
      ))}
    </div>
  )
}
