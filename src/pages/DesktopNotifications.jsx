import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getNotifications, getReadKeys, isNotificationRead, markNotificationsRead } from '../firebase/services/notificationsService'
import { kindOf, sectionOf, timeLabel, Thumb } from './MobileNotifications'
import { PageHead, Empty, Ico } from '../components/desk/Desk'
import '../styles/MobileNotifications.css'

// «Огоҳиномаҳо» барои компютер (ҳамон маълумоти версияи мобилӣ)
const ORDER = ['Имрӯз', 'Дирӯз', 'Ҳамин ҳафта', 'Пештар']

const DesktopNotifications = () => {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [unread, setUnread] = useState(() => new Set())
  const [open, setOpen] = useState(() => new Set())

  useEffect(() => {
    let cancelled = false
    const unsub = onAuthStateChanged(auth, async (user) => {
      setSignedIn(Boolean(user)); setLoading(true)
      try {
        const list = await getNotifications(user?.uid)
        if (cancelled) return
        const keys = getReadKeys()
        setUnread(new Set(list.filter((n) => !isNotificationRead(n, keys)).map((n) => n.key)))
        setItems(list); setError(false)
        markNotificationsRead(list, user?.uid)
      } catch (e) {
        console.error('Хатогии гирифтани огоҳиномаҳо:', e)
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })
    return () => { cancelled = true; unsub() }
  }, [])

  const sections = useMemo(() => {
    const g = new Map(ORDER.map((k) => [k, []]))
    items.forEach((n) => g.get(sectionOf(n.timestamp)).push(n))
    return ORDER.map((title) => ({ title, items: g.get(title) })).filter((s) => s.items.length)
  }, [items])

  const openItem = (n) => {
    if (n.bookId) return navigate(`/book/${n.bookId}`)
    if (/^https?:\/\//i.test(n.actionUrl)) return window.open(n.actionUrl, '_blank', 'noopener,noreferrer')
    setOpen((p) => { const s = new Set(p); s.has(n.key) ? s.delete(n.key) : s.add(n.key); return s })
  }

  return (
    <div className="kd kdn">
      <PageHead eyebrow="Огоҳиномаҳо" title="Навигариҳо барои шумо"
        sub={loading ? ' ' : unread.size ? `${unread.size} огоҳиномаи нав` : 'Ҳамаи огоҳиномаҳо хонда шудаанд'}>
        {!signedIn && !loading && <Link to="/login" className="kd-btn ghost">Воридшавӣ</Link>}
      </PageHead>
      {loading ? (
        <div className="kdn-list">{[0, 1, 2, 3].map((i) => <div key={i} className="kd-skel" style={{ height: 92, borderRadius: 20 }} />)}</div>
      ) : error ? (
        <Empty icon="bell" title="Огоҳиномаҳо бор нашуданд" text="Пайвасти интернетро санҷед ва саҳифаро нав кунед."
          action={<button type="button" className="kd-btn" onClick={() => window.location.reload()}>Аз нав</button>} />
      ) : items.length === 0 ? (
        <Empty icon="bell" title="Ҳоло огоҳинома нест"
          text={signedIn ? 'Дар бораи китобҳои нав, харидҳо ва обуна дар ин ҷо хабар медиҳем.' : 'Ворид шавед, то огоҳиномаҳои шахсӣ — харид ва обуна — низ дар ин ҷо пайдо шаванд.'} />
      ) : (
        <div className="kdn-list">
          {sections.map((s) => (
            <section key={s.title}>
              <h2 className="kdn-sec">{s.title}</h2>
              {s.items.map((n) => {
                const kind = kindOf(n)
                const isOpen = open.has(n.key)
                const clickable = n.bookId || /^https?:\/\//i.test(n.actionUrl)
                return (
                  <button key={n.key} type="button" className={`kdn-item ${unread.has(n.key) ? 'new' : ''}`} onClick={() => openItem(n)} aria-expanded={clickable ? undefined : isOpen}>
                    <Thumb n={n} />
                    <div className="kdn-body">
                      <div className="kdn-meta">
                        {kind.label && <span style={{ color: kind.tone }}>{kind.label}</span>}
                        <time>{timeLabel(n.timestamp)}</time>
                      </div>
                      <h3>{n.title}</h3>
                      {n.message && <p className={isOpen ? 'open' : ''}>{n.message}</p>}
                    </div>
                    {clickable && <Ico n="chev" />}
                  </button>
                )
              })}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

export default DesktopNotifications
