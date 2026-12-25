import { Link } from 'react-router-dom'
import hero from '../assets/hero.svg'
import { ContentIcon, EyeContactIcon, FillersIcon, PaceIcon, PausesIcon, PitchIcon } from '../components/icons.js'

const linkClass = 'font-medium text-indigo-600 underline hover:text-indigo-800'

const MEASURES = [
  { Icon: PaceIcon, name: 'Speaking speed', text: 'How many words you say each minute.' },
  { Icon: FillersIcon, name: 'Fillers', text: 'How often you say "um" and "uh", highlighted in your own words.' },
  { Icon: PausesIcon, name: 'Long pauses', text: 'Silences of more than 2 seconds.' },
  { Icon: PitchIcon, name: 'Pitch variation', text: 'Whether your voice moves or stays flat.' },
  { Icon: ContentIcon, name: 'Your answer', text: 'AI scores for accuracy, clarity and completeness, with quotes.' },
  { Icon: EyeContactIcon, name: 'Eye contact', text: 'How often you look at the camera, and how steady your head is.' },
]

// Landing page (FR-30).
export default function Landing() {
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-10 md:grid-cols-[3fr_2fr]">
        <div className="space-y-6">
          <h1 className="text-4xl font-semibold leading-tight text-slate-900">
            Practise interviews and see how you really come across
          </h1>
          <p className="max-w-prose text-lg leading-relaxed text-slate-600">
            Answer interview questions out loud. PrepBot shows you what you said, how you said it, and what to work on.
          </p>
          <Link
            to="/tips"
            className="inline-block rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700"
          >
            Start practising
          </Link>
        </div>
        <img src={hero} alt="" className="w-full" />
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-slate-900">What it measures</h2>
        <ul className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {MEASURES.map(({ Icon, name, text }) => (
            <li key={name} className="flex gap-3">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" aria-hidden />
              <div>
                <h3 className="font-medium text-slate-900">{name}</h3>
                <p className="text-slate-600">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-slate-600">
        New here? See <Link to="/how-it-works" className={linkClass}>how it works</Link>,{' '}
        <Link to="/privacy" className={linkClass}>what happens to your data</Link>, and{' '}
        <Link to="/about" className={linkClass}>who made PrepBot</Link>.
      </p>
    </div>
  )
}
