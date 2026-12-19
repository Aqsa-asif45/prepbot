import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Privacy() {
  return (
    <PagePlaceholder
      title="Privacy"
      reqs="FR-32, NFR-03 to NFR-05"
      owner="A, D"
      todo={[
        'Video never leaves the browser',
        'Audio goes to our server and is deleted after processing',
        'Transcript goes to the LLM provider (Gemini or Groq) unless the user skips content scoring',
        'Consent checkbox, remembered in the browser, required before the first session',
      ]}
    />
  )
}
