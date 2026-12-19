// Temporary page body used until each page is built.
// `reqs` lists the SRS requirement IDs the page must meet; `owner` is the team member.
export default function PagePlaceholder({ title, reqs, owner, todo = [], children }) {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-500">
        Placeholder · {reqs} · Owner: {owner}
      </p>
      {todo.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {todo.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {children}
    </section>
  )
}
