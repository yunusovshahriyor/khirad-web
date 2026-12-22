import { Link } from 'react-router-dom'
import '@fontsource-variable/literata/index.css'
import '../../styles/Desk.css'
import { isFreeBook, getPriceInfo } from '../../lib/pricing'

// Унсурҳои умумии саҳифаҳои компютер («китобхонаи гарм»). Дар телефон истифода намешаванд.

export const deadUrl = (url) => !url || String(url).startsWith('/api/placeholder') || String(url).includes('firebasestorage.googleapis.com')
export const hasCover = (b) => !deadUrl(b?.cover)
export const isAudio = (b) => Boolean(b?.narrator || b?.audioTracks?.length > 0 || b?.type === 'audio')
export const coverFirst = (a, b) => hasCover(b) - hasCover(a)

const P = {
  head: <><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z" /></>,
  book: <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z" />,
  mark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  folder: <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />,
  pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></>,
  send: <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  chev: <path d="m9 18 6-6-6-6" />,
  star: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />,
  check: <path d="M20 6 9 17l-5-5" />,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  tg: <path d="M21.5 4.5 2.8 11.7c-1 .4-1 1.6 0 1.9l4.7 1.5 1.8 5.6c.3.8 1.3 1 1.9.4l2.6-2.5 4.8 3.5c.7.5 1.7.1 1.9-.7l3.2-15.2c.2-1-.8-1.8-1.7-1.4z M9.6 14.6l8.5-7.6" />,
  sort: <path d="M3 6h18M6 12h12M10 18h4" />
}
export const Ico = ({ n, className = '' }) => (
  <svg className={`kd-ico ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
)

export const Cover = ({ book, className = '' }) => (
  <div className={`kd-cv ${className}`}>
    {hasCover(book)
      ? <img src={book.cover} alt={book.title || ''} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
      : null}
    <span className="kd-cv-ph" aria-hidden="true">{String(book?.title || '?').slice(0, 1)}</span>
    {isAudio(book) && <span className="kd-cv-au" title="Аудиокитоб"><Ico n="head" /></span>}
  </div>
)

export const Price = ({ book }) => {
  if (isFreeBook(book)) return <span className="kd-pr free">Ройгон</span>
  const info = getPriceInfo(book)
  return <span className="kd-pr">{info.onSale && <s>{info.original}</s>}{info.final} смн</span>
}

export const BookCard = ({ book, children }) => (
  <div className="kd-card">
    <Link to={`/book/${book.id}`} className="kd-card-link">
      <Cover book={book} />
      <h4>{book.title || 'Бе ном'}</h4>
      {book.author && <p>{book.author}</p>}
      <Price book={book} />
    </Link>
    {children}
  </div>
)

export const PageHead = ({ eyebrow, title, sub, children }) => (
  <header className="kd-head">
    <div>
      {eyebrow && <span className="kd-eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
    {children && <div className="kd-head-r">{children}</div>}
  </header>
)

export const Empty = ({ icon = 'book', title, text, action }) => (
  <div className="kd-empty">
    <span className="kd-empty-ic"><Ico n={icon} /></span>
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {action}
  </div>
)

export const GridSkeleton = ({ n = 12 }) => (
  <div className="kd-grid">{Array.from({ length: n }, (_, i) => <div key={i} className="kd-skel kd-skel-card" />)}</div>
)

export const Avatar = ({ name, image, size = 84, hue = 160 }) => {
  const initials = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span className="kd-ava" style={{ width: size, height: size, fontSize: size * 0.32, '--h': hue }}>
      <span>{initials}</span>
      {image && !deadUrl(image) && <img src={image} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
    </span>
  )
}

export const hueOf = (s) => [...String(s || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
