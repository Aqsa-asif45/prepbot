import { Link } from 'react-router-dom'
import { pageTitle, primaryButton } from '../components/styles.js'

export default function NotFound() {
  return (
    <section>
      <h1 className={pageTitle}>Page not found</h1>
      <p className="mt-3 text-lg text-mist">This address does not lead anywhere in PrepBot.</p>
      <Link to="/home" className={`mt-8 ${primaryButton}`}>
        Back to home
      </Link>
    </section>
  )
}
