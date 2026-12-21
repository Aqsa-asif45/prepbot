import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/home', label: 'Home' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/about', label: 'About' },
]

// Shared navbar and footer (FR-35).
export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <NavLink to="/home" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            PrepBot
          </NavLink>
          <ul className="flex flex-wrap gap-4 text-sm">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    isActive ? 'font-medium text-indigo-600' : 'text-slate-600 hover:text-slate-900'
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <p className="mx-auto max-w-5xl px-4 py-4 text-xs text-slate-500">
          PrepBot is a practice tool, not a hiring assessment. Scores are estimates.
        </p>
      </footer>
    </div>
  )
}
