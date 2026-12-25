import { Navigate, Outlet } from 'react-router-dom'
import { hasConsent } from '../consent.js'

// Sends the user to the Privacy page until they agree. Setup needs this too,
// because a custom job title or description goes to the AI from there.
export default function RequireConsent() {
  return hasConsent() ? <Outlet /> : <Navigate to="/privacy" replace state={{ needsConsent: true }} />
}
