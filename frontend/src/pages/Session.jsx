import { Link, useLocation } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Session() {
  // Set by the Setup page; empty if this page was opened directly.
  const { role, timeLimit, usedFallback } = useLocation().state ?? {}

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
      {role ? (
        <div className="text-sm">
          {usedFallback && (
            <p role="status" className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-amber-900">
              We could not make questions for your own role right now, so these are from the closest ready-made role.
            </p>
          )}
          <p className="font-medium text-slate-900">
            {role.title}: {role.questions.length} questions, {timeLimit} s each
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {role.questions.map((question) => (
              <li key={question.id}>{question.text}</li>
            ))}
          </ol>
        </div>
      ) : (
        <Link to="/setup" className="block text-sm font-medium text-indigo-600 hover:underline">
          Choose a role first
        </Link>
      )}
      <Link to="/results" className="text-sm font-medium text-indigo-600 hover:underline">
        See results →
      </Link>
    </PagePlaceholder>
  )
}
