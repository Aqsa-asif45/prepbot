const LABELS = { speaking: 'Speaking', listening: 'Listening to you', thinking: 'Thinking', waiting: 'Waiting for you' }

// The interviewer's side of the call: a drawn person who talks, listens (nods), thinks or waits.
// The movements are in index.css, and stay off for people who turned animations off.
export default function InterviewerTile({ state }) {
  return (
    <div
      className={`relative aspect-square overflow-hidden rounded-xl bg-indigo-100 sm:aspect-video ${
        state === 'speaking' ? 'outline outline-4 outline-indigo-500' : ''
      }`}
    >
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className={`interviewer interviewer-${state} h-full w-full`} aria-hidden>
        {/* Room */}
        <rect width="320" height="180" fill="#e0e7ff" />
        <rect x="18" y="22" width="62" height="74" rx="3" fill="#f8fafc" />
        <path d="M49 22v74M18 59h62" stroke="#c7d2fe" strokeWidth="3" />
        <path d="M236 62h66" stroke="#a5b4fc" strokeWidth="4" strokeLinecap="round" />
        <path d="M244 60V38h7v22M253 60V32h8v28M263 60V42h6v18" fill="#818cf8" />
        <path d="M284 60V48h12v12z" fill="#f8fafc" />
        <path d="M290 48c-7-3-8-10-7-15 6 2 8 7 7 15 0-7 3-12 8-13 1 6-2 11-8 13z" fill="#34a37a" />
        {/* Body */}
        <path d="M92 180c2-31 20-43 46-48h44c26 5 44 17 46 48z" fill="#312e81" />
        <path d="M141 130h38l-19 36z" fill="#f8fafc" />
        <path d="M141 130l-9 5 22 45h6zM179 130l9 5-22 45h-6z" fill="#3730a3" />
        <g className="interviewer-head">
          {/* Hair behind, neck, face, hair in front */}
          <path d="M122 82c0-30 15-46 38-46s38 16 38 46c0 18 2 32-6 40h-64c-8-8-6-22-6-40z" fill="#3b2a24" />
          <path d="M148 108h24v24c-6 8-18 8-24 0z" fill="#b97a56" />
          <path d="M131 78c0-22 11-32 29-32s29 10 29 32c0 25-14 42-29 42s-29-17-29-42z" fill="#d39a75" />
          <path d="M129 80c0-26 12-37 31-37s31 11 31 37c-5-6-8-13-9-20-10 4-30 4-38-4-3 9-8 18-15 24z" fill="#3b2a24" />
          <path d="M142 74q6-4 12-1M166 73q6-3 12 1" stroke="#3b2a24" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <g className="interviewer-eyes" fill="#1e1b2e">
            <ellipse cx="148" cy="82" rx="2.8" ry="3.4" />
            <ellipse cx="172" cy="82" rx="2.8" ry="3.4" />
          </g>
          <path d="M160 84l-3 11h5" stroke="#a9694a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {state === 'speaking' ? (
            <ellipse className="interviewer-mouth" cx="160" cy="104" rx="7" ry="4.5" fill="#7f2f33" />
          ) : (
            <path d="M151 102q9 7 18 0" stroke="#8f3f3f" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          )}
        </g>
      </svg>
      <p className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-2 py-1 text-xs font-medium text-white">
        Interviewer<span className="hidden sm:inline"> · {LABELS[state]}</span>
      </p>
    </div>
  )
}
