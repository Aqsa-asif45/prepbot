import { Link } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder.jsx'
import hero from '../assets/hero.svg'

export default function Landing() {
  return (
    <PagePlaceholder
      title="Practise interviews, get feedback on what you say and how you say it"
      reqs="FR-30"
      owner="A"
      todo={[
        'One-line description of PrepBot',
        'What it measures: pace, fillers, pauses, eye contact, content score',
        'Links to How it works, Privacy and About',
      ]}
    >
      <Link
        to="/tips"
        className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        Start practising
      </Link>
      <img src={hero} alt="" className="w-full max-w-md" />
    </PagePlaceholder>
  )
}
