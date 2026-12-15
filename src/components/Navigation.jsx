import { Link, useLocation } from 'react-router-dom'
import '../styles/Navigation.css'
import { tapHaptic } from '../haptics'

const TABS = [
  {
    to: '/my-books',
    label: 'Китобҳои ман',
    match: (p) => p.startsWith('/my-books') || p.startsWith('/bookmarks'),
    icon: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>
  },
  {
    to: '/search',
    label: 'Ҷустуҷӯ',
    match: (p) => p.startsWith('/search') || p.startsWith('/books') || p.startsWith('/categories'),
    icon: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>
  },
  {
    to: '/',
    label: 'Асосӣ',
    match: (p) => p === '/',
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  },
  {
    to: '/favorites',
    label: 'Писанддидаҳо',
    match: (p) => p.startsWith('/favorites'),
    icon: <path d="M19.5 12.6 12 20l-7.5-7.4a4.8 4.8 0 0 1 6.8-6.8l.7.7.7-.7a4.8 4.8 0 0 1 6.8 6.8z" />
  },
  {
    to: '/profile',
    label: 'Профил',
    match: (p) => p.startsWith('/profile') || p.startsWith('/login') || p.startsWith('/register'),
    icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>
  }
]

const Navigation = () => {
  const { pathname } = useLocation()

  return (
    <nav className="bottom-navigation" aria-label="Менюи асосӣ">
      {TABS.map((tab) => {
        const active = tab.match(pathname)
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`nav-item ${tab.to === '/' ? 'nav-home' : ''} ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
            aria-label={tab.label}
            title={tab.label}
            onClick={() => { if (!active) tapHaptic() }}
          >
            <span className="nav-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {tab.icon}
              </svg>
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

export default Navigation
