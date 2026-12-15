import { Link, useLocation } from 'react-router-dom'
import '../styles/Navigation.css'

const TABS = [
  {
    to: '/',
    label: 'Асосӣ',
    match: (p) => p === '/',
    icon: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  },
  {
    to: '/search',
    label: 'Ҷустуҷӯ',
    match: (p) => p.startsWith('/search') || p.startsWith('/books') || p.startsWith('/categories'),
    icon: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>
  },
  {
    to: '/favorites',
    label: 'Писандида',
    match: (p) => p.startsWith('/favorites') || p.startsWith('/bookmarks'),
    icon: <path d="M19.5 12.6 12 20l-7.5-7.4a4.8 4.8 0 0 1 6.8-6.8l.7.7.7-.7a4.8 4.8 0 0 1 6.8 6.8z" />
  },
  {
    to: '/notifications',
    label: 'Огоҳиҳо',
    match: (p) => p.startsWith('/notifications'),
    icon: <><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>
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
            className={`nav-item ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="nav-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {tab.icon}
              </svg>
            </span>
            <span className="nav-label">{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export default Navigation
