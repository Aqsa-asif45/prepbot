import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold text-slate-900">Page not found</h1>
      <Link to="/home" className="text-sm font-medium text-indigo-600 hover:underline">
        Back to home
      </Link>
    </section>
  )
}
