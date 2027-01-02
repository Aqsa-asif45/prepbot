import { pageTitle } from '../components/styles.js'

function Section({ title, children }) {
  return (
    <section className="space-y-4 rounded-3xl bg-panel p-6 md:p-8">
      <h2 className="text-2xl font-semibold text-cream">{title}</h2>
      {children}
    </section>
  )
}

// About page (FR-33).
// TODO (A): add the team members' names and the course name, if everyone agrees to be listed.
export default function About() {
  return (
    <div className="space-y-10 leading-relaxed text-mist">
      <div>
        <h1 className={`${pageTitle} text-cream`}>About PrepBot</h1>
        <p className="mt-3 max-w-2xl text-lg">
          PrepBot is a semester project by a student team for an artificial intelligence course. It is a practice tool,
          not a hiring assessment, and no score here says whether you would get a job.
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Section title="What runs behind it">
          <ul className="list-disc space-y-3 pl-5 marker:text-glow">
            <li>Whisper (small) turns your speech into text.</li>
            <li>librosa measures the pitch of your voice.</li>
            <li>Google MediaPipe finds your eyes and head position in your browser.</li>
            <li>GPT-OSS 120B on Groq writes questions, replies to you as the interviewer and scores answers. Google Gemini is the backup.</li>
          </ul>
        </Section>

        <Section title="What it gets wrong">
          <ul className="list-disc space-y-3 pl-5 marker:text-glow">
            <li>Some &ldquo;um&rdquo; and &ldquo;uh&rdquo; are missed. In our own test it found about 7 in every 10.</li>
            <li>&ldquo;Like&rdquo;, &ldquo;so&rdquo;, &ldquo;actually&rdquo; and &ldquo;basically&rdquo; are judged by a small model tested
              with only 4 people, so it is sometimes wrong.</li>
            <li>The same answer can get a slightly different AI score the next time.</li>
            <li>It works in English only, and unclear audio or strong background noise makes it less accurate.</li>
            <li>Eye contact is a simple estimate that has not been tested on many people yet. Glasses and dim light can
              confuse it.</li>
          </ul>
        </Section>
      </div>
    </div>
  )
}
