import { Link } from 'react-router-dom'
import { pageTitle, primaryButton } from '../components/styles.js'

const STEPS = [
  {
    title: 'Choose a role',
    text: 'Pick a ready-made role, or type your own job title or paste a job description. Then choose 3, 5 or 7 questions and how long you get for each.',
  },
  {
    title: 'Answer out loud',
    text: 'The interviewer asks a question aloud. You press Start answer when you are ready and Finish answer when you are done. With AI on, the interviewer reacts to what you said and may ask a follow-up, or explain the question again if you ask.',
  },
  {
    title: 'PrepBot listens back',
    text: 'Your answer is turned into text and your voice is measured while you do the next question. If you leave AI scoring on, the text is scored too.',
  },
  {
    title: 'See your results',
    text: 'Play back each answer, read what you said with the fillers highlighted, and see your numbers and comments. A new session replaces the old results.',
  },
]

// How it works page (FR-31).
// TODO (A): add an example results screenshot when the Results page is final.
export default function HowItWorks() {
  return (
    <div>
      <h1 className={pageTitle}>How it works</h1>
      <ol className="mt-10 grid gap-4 md:grid-cols-2">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-5 rounded-3xl bg-panel p-6 md:p-8">
            <span
              aria-hidden
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-glow text-2xl font-semibold text-bark"
            >
              {index + 1}
            </span>
            <div>
              <h2 className="text-xl font-semibold leading-snug">{title}</h2>
              <p className="mt-2 leading-relaxed text-mist">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-8 max-w-2xl leading-relaxed text-mist">
        Analysing an answer can take about as long as the answer itself. All numbers are estimates to help you practise.
      </p>
      <Link to="/tips" className={`mt-8 ${primaryButton}`}>
        Start practising
      </Link>
    </div>
  )
}
