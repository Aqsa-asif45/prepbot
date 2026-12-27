import { Link } from 'react-router-dom'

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
    <div className="max-w-2xl space-y-8">
      <h1 className="text-2xl font-semibold text-slate-900">How it works</h1>
      <ol className="space-y-6">
        {STEPS.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4">
            <span className="w-5 shrink-0 text-xl font-semibold text-indigo-600" aria-hidden>
              {index + 1}
            </span>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
              <p className="leading-relaxed text-slate-600">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="leading-relaxed text-slate-600">
        Analysing an answer can take about as long as the answer itself. All numbers are estimates to help you practise.
      </p>
      <Link
        to="/tips"
        className="inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
      >
        Start practising
      </Link>
    </div>
  )
}
