import { NavLink, Outlet, useLocation } from 'react-router-dom'

const links = [
  { to: '/home', label: 'Home' },
  { to: '/how-it-works', label: 'How it works' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/about', label: 'About' },
]

// These keep the old light look: the light of the screen on the face is part of the gaze recordings.
const LIGHT_PAGES = ['/collect/gaze', '/spike/mic', '/spike/face']

// Shared navbar and footer (FR-35).
// The home page is also full width, with the navbar on top of the 3D picture.
export default function Layout() {
  const path = useLocation().pathname.replace(/\/$/, '')
  const home = path === '/home'
  const dark = !LIGHT_PAGES.includes(path)
  const active = dark ? 'font-medium text-cream' : 'font-medium text-indigo-600'
  const inactive = dark ? 'text-mist hover:text-cream' : 'text-slate-600 hover:text-slate-900'

  return (
    <div className={`flex min-h-screen flex-col ${dark ? 'relative bg-room font-display text-cream [color-scheme:dark]' : ''}`}>
      <header className={home ? 'absolute inset-x-0 top-0 z-10' : dark ? '' : 'border-b border-slate-200 bg-white'}>
        <nav className={`mx-auto flex items-center justify-between ${dark ? 'max-w-7xl gap-2 px-6 py-5 md:px-12' : 'max-w-5xl gap-4 px-4 py-3'}`}>
          <NavLink
            to="/home"
            className={`flex items-center gap-2 font-semibold ${dark ? 'text-base text-cream sm:text-lg' : 'text-lg text-slate-900'}`}
          >
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            PrepBot
          </NavLink>
          <ul className={`flex flex-wrap ${dark ? 'gap-3 text-xs sm:gap-4 sm:text-sm' : 'gap-4 text-sm'}`}>
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) => (isActive ? active : inactive)}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className={home ? 'flex-1' : `mx-auto w-full flex-1 ${dark ? 'max-w-7xl px-6 pb-20 pt-8 md:px-12' : 'max-w-5xl px-4 py-8'}`}>
        <Outlet />
      </main>

      <footer className={dark ? 'border-t border-white/10' : 'border-t border-slate-200 bg-white'}>
        <p className={`mx-auto py-4 text-xs ${dark ? 'max-w-7xl px-6 text-mist md:px-12' : 'max-w-5xl px-4 text-slate-500'}`}>
          PrepBot is a practice tool, not a hiring assessment. Scores are estimates.
        </p>
      </footer>
    </div>
  )
}
