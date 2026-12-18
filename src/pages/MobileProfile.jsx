import LegalFooter from '../components/LegalFooter'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById } from '../firebase/services/usersService'
import { getBookById } from '../firebase/services/booksService'
import { logoutUser } from '../firebase/services/authService'
import { isIos, isStandalone, onInstallAvailable, promptInstall } from '../pwa'
import { Cover } from './MobileHome'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileProfile.css'

// Профили мобилӣ: корти корбар, омор, давоми хондан ва менюи гурӯҳбандишуда

const SITE_URL = 'https://khirad.ru'

const toSeconds = (value) => {
  if (!value) return 0
  if (typeof value.seconds === 'number') return value.seconds
  const t = new Date(value).getTime()
  return Number.isNaN(t) ? 0 : t / 1000
}

const svg = (children, props = {}) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    {children}
  </svg>
)

const Icon = {
  crown: svg(<path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5z" />),
  books: svg(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>),
  heart: svg(<path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3 4.5 6.6 4.5c2 0 3.4 1.1 4.2 2.3l1.2 1.6 1.2-1.6c.8-1.2 2.2-2.3 4.2-2.3 3.6 0 5.7 3.6 4.2 7.1C19.5 16.4 12 21 12 21z" />),
  bookmark: svg(<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />),
  history: svg(<><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></>),
  bell: svg(<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>),
  install: svg(<><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M12 7v7" /><path d="m9 11 3 3 3-3" /></>),
  share: svg(<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  info: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 16v-5M12 8h.01" /></>),
  logout: svg(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>),
  chevron: svg(<path d="m9 6 6 6-6 6" />, { strokeWidth: 2.4 }),
  play: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.5A1 1 0 0 0 8 5.5z" /></svg>,
  user: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>)
}

const METHOD_LABELS = { email: 'Email', google: 'Google', telegram: 'Telegram', phone: 'Телефон' }

const Avatar = ({ src, name }) => {
  const [broken, setBroken] = useState(false)
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?'
  return (
    <div className="pf-avatar">
      {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : <span>{letter}</span>}
    </div>
  )
}

const Row = ({ icon, tone, title, value, onClick, to, danger }) => {
  const inner = (
    <>
      <span className="pf-row-icon" style={tone ? { '--tone': tone } : undefined}>{icon}</span>
      <span className="pf-row-title">{title}</span>
      {value != null && <span className="pf-row-value">{value}</span>}
      {!danger && <span className="pf-row-chevron">{Icon.chevron}</span>}
    </>
  )
  const className = `pf-row ${danger ? 'pf-row-danger' : ''}`
  return to ? (
    <Link to={to} className={className}>{inner}</Link>
  ) : (
    <button type="button" className={className} onClick={onClick}>{inner}</button>
  )
}

const Sheet = ({ open, onClose, children }) => {
  if (!open) return null
  return (
    <div className="pf-sheet-backdrop" onClick={onClose} data-no-ptr>
      <div className="pf-sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pf-sheet-grip" />
        {children}
      </div>
    </div>
  )
}

const MobileProfile = () => {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lastBook, setLastBook] = useState(null)
  const [canInstall, setCanInstall] = useState(false)
  const [sheet, setSheet] = useState(null) // 'logout' | 'about' | 'ios'
  const [loggingOut, setLoggingOut] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => onInstallAvailable((prompt) => setCanInstall(Boolean(prompt))), [])

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (current) => {
      setUser(current)
      setLastBook(null)
      if (!current) {
        setData(null)
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const userData = (await getUserById(current.uid)) || {}
        setData(userData)
        const latest = [...(userData.readingHistory || [])]
          .filter((item) => item && typeof item === 'object' && item.bookId)
          .sort((a, b) => toSeconds(b.lastReadAt) - toSeconds(a.lastReadAt))[0]
        if (latest) {
          getBookById(latest.bookId)
            .then((book) => book?.id && setLastBook({ book, progress: Number(latest.progress) }))
            .catch(() => {})
        }
      } catch (err) {
        console.error('Хатогии гирифтани маълумоти корбар:', err)
        setData({})
      } finally {
        setLoading(false)
      }
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(''), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const showInstall = !isStandalone() && (canInstall || isIos())

  const handleInstall = async () => {
    tapHaptic()
    if (canInstall) {
      await promptInstall()
    } else {
      setSheet('ios')
    }
  }

  const handleShare = async () => {
    tapHaptic()
    const payload = { title: 'Хирад', text: 'Китобхонаи электронии «Хирад»', url: SITE_URL }
    try {
      if (navigator.share) {
        await navigator.share(payload)
        return
      }
      await navigator.clipboard.writeText(SITE_URL)
      setToast('Пайванд нусхабардорӣ шуд')
    } catch (err) {
      if (err?.name !== 'AbortError') setToast(SITE_URL)
    }
  }

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await logoutUser()
      setSheet(null)
      navigate('/', { replace: true })
    } catch (err) {
      console.error('Хатогии баромад:', err)
      setToast('Хатогӣ ҳангоми баромад. Боз кӯшиш кунед.')
    } finally {
      setLoggingOut(false)
    }
  }

  const signedIn = Boolean(user)
  const name = data?.nameUser || data?.name || user?.displayName || user?.email?.split('@')[0] || 'Корбар'
  const email = data?.emailUser || data?.email || user?.email || user?.phoneNumber || ''
  const photo = data?.imageUser || data?.avatar || user?.photoURL || ''
  const method = METHOD_LABELS[data?.registrationMethod] || data?.registrationMethod || ''

  const counts = {
    purchased: data?.purchasedBooks?.length || 0,
    favorites: data?.favoriteBooks?.length || 0,
    read: new Set((data?.readingHistory || []).map((h) => (typeof h === 'string' ? h : h?.bookId)).filter(Boolean)).size,
    saved: data?.bookmarks?.length || 0
  }

  const progress = lastBook && lastBook.progress > 0 && lastBook.progress <= 100 ? Math.round(lastBook.progress) : null

  return (
    <div className="mobile-home mobile-profile">
      <header className="mh-appbar">
        <h1 className="mh-brand">Профил</h1>
      </header>

      {loading ? (
        <div className="pf-wrap">
          <div className="pf-card pf-card-skel">
            <div className="pf-avatar mh-sk" />
            <div style={{ flex: 1 }}>
              <div className="mh-sk mh-sk-line" style={{ width: '60%' }} />
              <div className="mh-sk mh-sk-line short" />
            </div>
          </div>
        </div>
      ) : (
        <div className="pf-wrap">
          {signedIn ? (
            <section className="pf-card">
              <Avatar src={photo} name={name} />
              <div className="pf-id">
                <h2 className="pf-name">{name}</h2>
                {email && <p className="pf-email">{email}</p>}
                {method && <span className="pf-method">{method}</span>}
              </div>
            </section>
          ) : (
            <section className="pf-card pf-guest">
              <div className="pf-avatar pf-avatar-guest">{Icon.user}</div>
              <h2 className="pf-name">Хуш омадед ба Хирад</h2>
              <p className="pf-email">Ворид шавед, то китобҳои харидашуда, писанддидаҳо ва давоми хондан дар ҳамаи дастгоҳҳо бо шумо бошанд.</p>
              <div className="pf-guest-actions">
                <button type="button" className="pf-btn pf-btn-primary" onClick={() => navigate('/login')}>Воридшавӣ</button>
                <button type="button" className="pf-btn pf-btn-soft" onClick={() => navigate('/register')}>Бақайдгирӣ</button>
              </div>
            </section>
          )}

          {signedIn && (
            <section className="pf-stats">
              <Link to="/my-books" className="pf-stat">
                <strong>{counts.purchased}</strong><span>Харидашуда</span>
              </Link>
              <Link to="/favorites" className="pf-stat">
                <strong>{counts.favorites}</strong><span>Писандида</span>
              </Link>
              <Link to="/my-books?tab=history" className="pf-stat">
                <strong>{counts.read}</strong><span>Хондашуда</span>
              </Link>
            </section>
          )}

          {lastBook && (
            <Link
              to={`/book/${lastBook.book.id}`}
              className="pf-continue"
            >
              <Cover book={lastBook.book} className="pf-continue-cover" />
              <div className="pf-continue-body">
                <span className="pf-continue-kicker">Хонданро давом диҳед</span>
                <span className="pf-continue-title">{lastBook.book.title || 'Бе ном'}</span>
                <span className="pf-continue-author">{lastBook.book.author || ''}</span>
                {progress != null && (
                  <span className="pf-progress" aria-label={`${progress}%`}>
                    <span style={{ width: `${progress}%` }} />
                  </span>
                )}
              </div>
              <span className="pf-continue-play">{Icon.play}</span>
            </Link>
          )}

          {signedIn && (
            <section className="pf-group">
              <h3 className="pf-group-title">Китобхонаи ман</h3>
              <div className="pf-list">
                <Row icon={Icon.books} tone="#48877a" title="Китобҳои ман" value={counts.purchased || null} to="/my-books" />
                <Row icon={Icon.heart} tone="#e0525e" title="Писанддидаҳо" value={counts.favorites || null} to="/favorites" />
                <Row icon={Icon.bookmark} tone="#c98a2e" title="Нигоҳдошта" value={counts.saved || null} to="/my-books?tab=saved" />
                <Row icon={Icon.history} tone="#5b6fa8" title="Таърихчаи хондан" to="/my-books?tab=history" />
              </div>
            </section>
          )}

          <section className="pf-group">
            <h3 className="pf-group-title">Барнома</h3>
            <div className="pf-list">
              <Row icon={Icon.crown} tone="#c98a2e" title="Обуна" value={data?.hasActiveSubscription ? 'Фаъол' : null} to="/subscription" />
              <Row icon={Icon.bell} tone="#7a6aa6" title="Огоҳиномаҳо" to="/notifications" />
              {showInstall && (
                <Row icon={Icon.install} tone="#1e4a40" title="Насб кардани барнома" onClick={handleInstall} />
              )}
              <Row icon={Icon.share} tone="#4f8a9e" title="Ба дӯстон фиристодан" onClick={handleShare} />
              <Row icon={Icon.mail} tone="#a0565f" title="Тамос бо мо" to="/contact" />
              <Row icon={Icon.info} tone="#707a75" title="Дар бораи барнома" onClick={() => setSheet('about')} />
            </div>
          </section>

          {signedIn && (
            <section className="pf-group">
              <div className="pf-list">
                <Row icon={Icon.logout} tone="#d94452" title="Баромад аз ҳисоб" danger onClick={() => { tapHaptic(); setSheet('logout') }} />
              </div>
            </section>
          )}

          <LegalFooter compact />
        </div>
      )}

      <Sheet open={sheet === 'logout'} onClose={() => !loggingOut && setSheet(null)}>
        <h3 className="pf-sheet-title">Аз ҳисоб бароед?</h3>
        <p className="pf-sheet-text">Китобҳо ва писанддидаҳои шумо нигоҳ дошта мешаванд. Барои дидани онҳо дубора ворид шавед.</p>
        <button type="button" className="pf-btn pf-btn-danger" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? 'Дар ҳоли баромад…' : 'Баромад'}
        </button>
        <button type="button" className="pf-btn pf-btn-ghost" onClick={() => setSheet(null)} disabled={loggingOut}>Бекор</button>
      </Sheet>

      <Sheet open={sheet === 'about'} onClose={() => setSheet(null)}>
        <img className="pf-about-logo" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
        <h3 className="pf-sheet-title">Хирад</h3>
        <p className="pf-sheet-text">Китобхонаи электронӣ ва аудиокитобҳо ба забони тоҷикӣ. Китобҳоро хонед, гӯш кунед ва писанддидаҳоятонро дар як ҷо нигоҳ доред.</p>
        <button type="button" className="pf-btn pf-btn-soft" onClick={() => setSheet(null)}>Хуб</button>
      </Sheet>

      <Sheet open={sheet === 'ios'} onClose={() => setSheet(null)}>
        <h3 className="pf-sheet-title">Насб дар iPhone</h3>
        <ol className="pf-steps">
          <li>Дар Safari тугмаи <b>«Мубодила»</b> (квадрат бо тир ба боло)-ро пахш кунед.</li>
          <li><b>«На экран „Домой“»</b> / <b>«Add to Home Screen»</b>-ро интихоб кунед.</li>
          <li><b>«Добавить»</b>-ро пахш кунед.</li>
        </ol>
        <button type="button" className="pf-btn pf-btn-soft" onClick={() => setSheet(null)}>Фаҳмо</button>
      </Sheet>

      {toast && <div className="pf-toast" role="status">{toast}</div>}
    </div>
  )
}

export default MobileProfile
