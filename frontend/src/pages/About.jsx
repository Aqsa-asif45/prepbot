function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  )
}

// About page (FR-33).
// TODO (A): add the team members' names and the course name, if everyone agrees to be listed.
export default function About() {
  return (
    <div className="max-w-2xl space-y-8 leading-relaxed text-slate-700">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-slate-900">About PrepBot</h1>
        <p>
          PrepBot is a semester project by a student team for an artificial intelligence course. It is a practice tool,
          not a hiring assessment, and no score here says whether you would get a job.
        </p>
      </div>

      <Section title="What runs behind it">
        <ul className="list-disc space-y-1 pl-5">
          <li>Whisper (small) turns your speech into text.</li>
          <li>librosa measures the pitch of your voice.</li>
          <li>Google MediaPipe finds your eyes and head position in your browser.</li>
          <li>GPT-OSS 120B on Groq writes questions, replies to you as the interviewer and scores answers. Google Gemini is the backup.</li>
        </ul>
      </Section>

      <Section title="What it gets wrong">
        <ul className="list-disc space-y-1 pl-5">
          <li>Some fillers are missed. In our own test it found about 7 in every 10.</li>
          <li>Words such as &ldquo;like&rdquo; and &ldquo;so&rdquo; are not counted as fillers yet.</li>
          <li>The same answer can get a slightly different AI score the next time.</li>
          <li>It works in English only, and unclear audio or strong background noise makes it less accurate.</li>
          <li>Eye contact is a simple estimate that has not been tested on many people yet. Glasses and dim light can
            confuse it.</li>
        </ul>
      </Section>
    </div>
  )
}
