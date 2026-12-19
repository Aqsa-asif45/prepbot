import { Link } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Session() {
  return (
    <PagePlaceholder
      title="Session"
      reqs="FR-05 to FR-10"
      owner="A, B"
      todo={[
        'Camera and mic permission with live preview',
        'Gaze calibration (B)',
        'One question at a time with countdown; auto-stop at zero; skip button',
        'Audio-only mode when the camera is denied',
        '"Face not detected" warning (B)',
      ]}
    >
      <Link to="/results" className="text-sm font-medium text-indigo-600 hover:underline">
        See results →
      </Link>
    </PagePlaceholder>
  )
}
