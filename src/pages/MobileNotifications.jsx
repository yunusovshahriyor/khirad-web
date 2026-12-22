import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import {
  getNotifications,
  getReadKeys,
  isNotificationRead,
  markNotificationsRead
} from '../firebase/services/notificationsService'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileNotifications.css'

// «Огоҳиномаҳо»: огоҳиномаҳои умумӣ ва шахсӣ, гурӯҳбандӣ аз рӯи сана

const svg = (children) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)

const Icon = {
  back: svg(<path d="m15 18-6-6 6-6" />),
  bell: svg(<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>),
  book: svg(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>),
  unlock: svg(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.8-1.2" /></>),
  crown: svg(<path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5z" />),
  gift: svg(<><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M5 12v9h14v-9" /><path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5M12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5" /></>),
  chevron: svg(<path d="m9 6 6 6-6 6" />)
}

const KINDS = {
  new_book: { icon: Icon.book, tone: '#48877a', label: 'Китоби нав' },
  book_access: { icon: Icon.unlock, tone: '#c98a2e', label: 'Дастрасӣ' },
  subscription: { icon: Icon.crown, tone: '#7a6aa6', label: 'Обуна' },
  promo: { icon: Icon.gift, tone: '#a0565f', label: 'Пешниҳод' },
  default: { icon: Icon.bell, tone: '#4f8a9e', label: '' }
}

export const kindOf = (n) => {
  if (KINDS[n.category]) return KINDS[n.category]
  if (n.category?.startsWith('subscription')) return KINDS.subscription
  if (n.actionType === 'book' || n.bookId) return KINDS.new_book
  return KINDS.default
}

const DAY = 24 * 60 * 60 * 1000
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }

export const sectionOf = (ts) => {
  if (!ts) return 'Пештар'
  const today = startOfDay(Date.now())
  if (ts >= today) return 'Имрӯз'
  if (ts >= today - DAY) return 'Дирӯз'
  if (ts >= today - 6 * DAY) return 'Ҳамин ҳафта'
  return 'Пештар'
}

const MONTHS = ['январ', 'феврал', 'март', 'апрел', 'май', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр']
const pad = (n) => String(n).padStart(2, '0')

export const timeLabel = (ts) => {
  if (!ts) return ''
  const diff = Date.now() - ts
  if (diff < 60 * 1000) return 'ҳоло'
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} дақ пеш`
  const d = new Date(ts)
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (ts >= startOfDay(Date.now())) return hm
  if (ts >= startOfDay(Date.now()) - DAY) return `дирӯз, ${hm}`
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ` ${d.getFullYear()}`}`
}

export const Thumb = ({ n }) => {
  const [broken, setBroken] = useState(false)
  const kind = kindOf(n)
  if (n.imageUrl && !broken) {
    return (
      <span className="nt-thumb nt-thumb-img">
        <img src={n.imageUrl} alt="" loading="lazy" onError={() => setBroken(true)} />
        <span className="nt-thumb-kind" style={{ '--tone': kind.tone }}>{kind.icon}</span>
      </span>
    )
  }
  return <span className="nt-thumb" style={{ '--tone': kind.tone }}>{kind.icon}</span>
}

const MobileNotifications = () => {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [unreadAtOpen, setUnreadAtOpen] = useState(() => new Set())
  const [expanded, setExpanded] = useState(() => new Set())

  useEffect(() => {
    let cancelled = false
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setSignedIn(Boolean(user))
      setLoading(true)
      try {
        const list = await getNotifications(user?.uid)
        if (cancelled) return
        const readKeys = getReadKeys()
        // Хонданашудаҳоро дар ин боздид нишон медиҳем, вале нишони зангӯла фавран тоза мешавад
        setUnreadAtOpen(new Set(list.filter((n) => !isNotificationRead(n, readKeys)).map((n) => n.key)))
        setItems(list)
        setError(false)
        markNotificationsRead(list, user?.uid)
      } catch (err) {
        console.error('Хатогии гирифтани огоҳиномаҳо:', err)
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })
    return () => { cancelled = true; unsubscribe() }
  }, [])

  const sections = useMemo(() => {
    const order = ['Имрӯз', 'Дирӯз', 'Ҳамин ҳафта', 'Пештар']
    const groups = new Map(order.map((k) => [k, []]))
    items.forEach((n) => groups.get(sectionOf(n.timestamp)).push(n))
    return order.map((title) => ({ title, items: groups.get(title) })).filter((s) => s.items.length > 0)
  }, [items])

  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/')
  }

  const openItem = (n) => {
    tapHaptic()
    if (n.bookId) {
      navigate(`/book/${n.bookId}`)
      return
    }
    if (/^https?:\/\//i.test(n.actionUrl)) {
      window.open(n.actionUrl, '_blank', 'noopener,noreferrer')
      return
    }
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(n.key)) next.delete(n.key)
      else next.add(n.key)
      return next
    })
  }

  const unreadCount = unreadAtOpen.size

  return (
    <div className="mobile-home mobile-notifications">
      <header className="nt-topbar">
        <button type="button" className="nt-back" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <h1>Огоҳиномаҳо</h1>
        <span className="nt-topbar-spacer" />
      </header>

      {!loading && !error && unreadCount > 0 && (
        <p className="nt-summary">{unreadCount} огоҳиномаи нав</p>
      )}

      {loading ? (
        <div className="nt-wrap">
          <div className="nt-list">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="nt-item nt-skel">
                <span className="nt-thumb mh-sk" />
                <span className="nt-body">
                  <span className="mh-sk mh-sk-line" style={{ width: '70%', marginTop: 2 }} />
                  <span className="mh-sk mh-sk-line" />
                  <span className="mh-sk mh-sk-line short" />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="nt-empty">
          <div className="nt-empty-art">{Icon.bell}</div>
          <h3>Огоҳиномаҳо бор нашуданд</h3>
          <p>Пайвастшавиро тафтиш кунед ва саҳифаро аз боло ба поён кашед.</p>
        </div>
      ) : items.length === 0 ? (
        <div className="nt-empty">
          <div className="nt-empty-art">{Icon.bell}</div>
          <h3>Ҳоло огоҳинома нест</h3>
          <p>Дар бораи китобҳои нав ва харидҳои шумо дар ин ҷо хабар медиҳем.</p>
          {!signedIn && (
            <button type="button" className="nt-btn" onClick={() => navigate('/login')}>Воридшавӣ</button>
          )}
        </div>
      ) : (
        <div className="nt-wrap">
          {sections.map((section) => (
            <section key={section.title} className="nt-section">
              <h2 className="nt-section-title">{section.title}</h2>
              <div className="nt-list">
                {section.items.map((n) => {
                  const unread = unreadAtOpen.has(n.key)
                  const isOpen = expanded.has(n.key)
                  const kind = kindOf(n)
                  const actionable = Boolean(n.bookId) || /^https?:\/\//i.test(n.actionUrl)
                  return (
                    <button
                      key={n.key}
                      type="button"
                      className={`nt-item ${unread ? 'unread' : ''} ${isOpen ? 'open' : ''}`}
                      onClick={() => openItem(n)}
                    >
                      <Thumb n={n} />
                      <span className="nt-body">
                        <span className="nt-head">
                          <span className="nt-title">{n.title || kind.label || 'Огоҳинома'}</span>
                          <span className="nt-time">{timeLabel(n.timestamp)}</span>
                        </span>
                        {n.message && <span className="nt-message">{n.message}</span>}
                        {(kind.label || actionable) && (
                          <span className="nt-foot">
                            {kind.label && <span className="nt-tag" style={{ '--tone': kind.tone }}>{kind.label}</span>}
                            {n.bookId && <span className="nt-cta">Кушодан {Icon.chevron}</span>}
                          </span>
                        )}
                      </span>
                      {unread && <span className="nt-dot" aria-label="Нав" />}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
          {!signedIn && (
            <button type="button" className="nt-hint" onClick={() => navigate('/login')}>
              <span>Ворид шавед, то огоҳиномаҳои шахсӣ дар бораи харидҳо ва муаллифони дӯстдоштаатонро гиред.</span>
              {Icon.chevron}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default MobileNotifications
