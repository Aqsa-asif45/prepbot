import { compareTries } from '../results/analysis.js'
import { useAnswerPlayer } from '../results/useAnswerPlayer.js'

const CHANGES = {
  better: { text: '▲ Better', className: 'text-green-700' },
  worse: { text: '▼ Worse', className: 'text-red-700' },
  same: { text: 'About the same', className: 'text-slate-500' },
}

const round = (value) => Math.round(value * 10) / 10

function summary(rows) {
  const names = (change) => rows.filter((row) => row.change === change).map((row) => row.label.replace(/ (per minute|%|\(of 5\))$/, '').toLowerCase())
  const better = names('better')
  const worse = names('worse')
  if (!better.length && !worse.length) return 'About the same as your first try.'
  return [better.length && `Better: ${better.join(', ')}.`, worse.length && `Worse: ${worse.join(', ')}.`].filter(Boolean).join(' ')
}

// The first and the latest try at one question, side by side.
export default function TryComparison({ first, latest }) {
  const { audioProps } = useAnswerPlayer()
  const rows = compareTries(first.result, latest)
  return (
    <div className="space-y-3 rounded-lg bg-indigo-50 p-4">
      <h3 className="font-semibold text-slate-900">Your first try and now</h3>
      {rows.length > 0 && (
        <>
          <p className="text-sm text-slate-700">{summary(rows)}</p>
          <table className="w-full max-w-xl text-left text-sm text-slate-700">
            <thead>
              <tr className="text-slate-600">
                <td />
                <th scope="col" className="py-1 pr-3 font-medium">First</th>
                <th scope="col" className="py-1 pr-3 font-medium">Now</th>
                <td />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ label, before, after, change }) => (
                <tr key={label} className="border-t border-indigo-100">
                  <th scope="row" className="py-1.5 pr-3 font-normal">{label}</th>
                  <td className="py-1.5 pr-3 tabular-nums">{round(before)}</td>
                  <td className="py-1.5 pr-3 font-semibold tabular-nums text-slate-900">{round(after)}</td>
                  <td className={`py-1.5 ${CHANGES[change]?.className ?? ''}`}>{CHANGES[change]?.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-slate-500">Small changes can be chance. The AI can score the same answer 1 point higher or lower, so only 2 points or more count.</p>
        </>
      )}
      <div className="space-y-1">
        <p className="text-sm text-slate-600">Listen to your first try</p>
        <audio controls src={first.url} className="w-full" {...audioProps} />
      </div>
    </div>
  )
}
