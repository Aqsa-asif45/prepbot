import { Link } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Tips() {
  return (
    <PagePlaceholder
      title="Before you start"
      reqs="FR-34"
      owner="A, B"
      todo={['Good lighting on your face', 'Camera at eye level', 'Quiet room', '"Don\'t show again" option']}
    >
      <Link to="/setup" className="text-sm font-medium text-indigo-600 hover:underline">
        Continue to setup →
      </Link>
    </PagePlaceholder>
  )
}
