import { Link } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Setup() {
  return (
    <PagePlaceholder
      title="Set up your session"
      reqs="FR-01 to FR-04"
      owner="A, D"
      todo={[
        'Preset roles: Software Engineering, UI/UX Design, Business',
        'Custom role title or pasted job description (max 4,000 characters)',
        'Number of questions (3 to 5) and time limit (60, 90 or 120 s)',
      ]}
    >
      <Link to="/session" className="text-sm font-medium text-indigo-600 hover:underline">
        Start session →
      </Link>
    </PagePlaceholder>
  )
}
