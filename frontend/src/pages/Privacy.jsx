import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { hasConsent, saveConsent } from '../consent.js'

const primaryButton =
  'inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700'
const linkClass = 'font-medium text-indigo-600 underline hover:text-indigo-800'

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  )
}

// Privacy page and consent (FR-32, NFR-03 to NFR-05).
// Keep this in step with what the app really sends, and raise VERSION in consent.js when that changes.
export default function Privacy() {
  const navigate = useNavigate()
  const needsConsent = Boolean(useLocation().state?.needsConsent)
  const [agreed, setAgreed] = useState(hasConsent)
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    if (!checked) {
      setError('Tick the box to continue.')
      return
    }
    saveConsent(true)
    navigate('/setup')
  }

  function withdraw() {
    saveConsent(false)
    setAgreed(false)
    setChecked(false)
  }

  return (
    <div className="max-w-2xl space-y-8 leading-relaxed text-slate-700">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900">Your privacy</h1>
        <p>
          {needsConsent && !agreed
            ? 'Before your first session, please read where your data goes and agree at the bottom of this page.'
            : 'What PrepBot does with your video, your voice and your words.'}
        </p>
      </div>

      <Section title="Stays in your browser">
        <ul className="list-disc space-y-1 pl-5">
          <li>Your camera video. It is shown to you, but never recorded or uploaded.</li>
          <li>Which questions you already had, so that you get new ones next time.</li>
          <li>Your results and the recordings you can play back. Refreshing or closing the tab clears them.</li>
        </ul>
      </Section>

      <Section title="Goes to the PrepBot server">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Your recorded answers. The server turns them into text and measures your voice, then deletes its copy of
            the recording. PrepBot does not keep the text or the results.
          </li>
          <li>Numbers about where you look and how your head moves while you answer. No pictures.</li>
          <li>The role and settings you choose.</li>
        </ul>
      </Section>

      <Section title="Goes to AI companies">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            If you choose &ldquo;My own role&rdquo;, the job title and description go to Groq, or to Google Gemini if
            Groq is not working, to write your questions. For a ready-made role, only its name and our own questions are sent, to get
            new questions. That happens only when AI is switched on.
          </li>
          <li>
            To score what you say and let the interviewer reply to it, the text of your answers goes to the same companies, never your voice or video.
            You can switch this off on the setup page before each session.
          </li>
        </ul>
        <p>
          These companies handle what they receive under their own rules, and free plans may let them keep it or use it
          to improve their products. Do not paste or say names, phone numbers or other private details. Read the{' '}
          <a href="https://groq.com/privacy-policy" target="_blank" rel="noreferrer" className={linkClass}>
            Groq privacy policy
          </a>{' '}
          and the{' '}
          <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer" className={linkClass}>
            Gemini API terms
          </a>
          .
        </p>
      </Section>

      <Section title="Eye contact tracking">
        <p>
          This uses Google MediaPipe. It runs in your browser and does not send your video, but it is downloaded from
          Google and sends Google usage data about the tool. To avoid it, block the camera when the browser asks and
          continue with audio only.
        </p>
      </Section>

      {agreed ? (
        <div className="space-y-4 border-t border-slate-200 pt-6">
          <p>You agreed to this in this browser.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/setup" className={primaryButton}>
              Continue to setup
            </Link>
            <button type="button" onClick={withdraw} className={`text-sm ${linkClass}`}>
              Withdraw my agreement
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-slate-200 pt-6">
          <label className="flex cursor-pointer items-start gap-3 text-slate-900">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => {
                setChecked(event.target.checked)
                setError('')
              }}
              aria-describedby={error ? 'consent-error' : undefined}
              className="mt-1.5 h-4 w-4 shrink-0 accent-indigo-600"
            />
            <span>
              I agree that my recorded answers and eye contact numbers go to the PrepBot server. I also agree that any job title or
              description I enter, and the text of my answers when AI scoring is on, go to Groq or Google Gemini.
            </span>
          </label>
          {error && (
            <p id="consent-error" role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" className={primaryButton}>
            Agree and continue
          </button>
        </form>
      )}
    </div>
  )
}
