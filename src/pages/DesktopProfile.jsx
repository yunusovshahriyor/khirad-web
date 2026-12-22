import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById, getSubscription } from '../firebase/services/usersService'
import { getBookById } from '../firebase/services/booksService'
import { logoutUser } from '../firebase/services/authService'
import { PLANS } from '../lib/plans'
import { PageHead, Empty, Ico, Avatar, Cover, hueOf } from '../components/desk/Desk'

// Профил барои компютер
const METHOD = { email: 'Email', google: 'Google', telegram: 'Telegram', phone: 'Телефон' }
const secs = (v) => (typeof v?.seconds === 'number' ? v.seconds : v ? new Date(v).getTime() / 1000 || 0 : 0)
const fmt = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })

const DesktopProfile = () => {
  const navigate = useNavigate()
  const [user, setUser] = useState(undefined)
  const [data, setData] = useState(null)
  const [sub, setSub] = useState(null)
  const [last, setLast] = useState(null)
  const [confirmOut, setConfirmOut] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u || null); setLast(null)
    if (!u) { setData(null); return }
    try {
      const [d, s] = await Promise.all([getUserById(u.uid).catch(() => ({})), getSubscription(u.uid)])
      setData(d || {}); setSub(s)
      const l = [...((d && d.readingHistory) || [])].filter((x) => x && typeof x === 'object' && x.bookId).sort((a, b) => secs(b.lastReadAt) - secs(a.lastReadAt))[0]
      if (l) getBookById(l.bookId).then((book) => book?.id && setLast({ book, progress: Number(l.progress) })).catch(() => {})
    } catch (e) {
      console.error('Хатогии гирифтани профил:', e); setData({})
    }
  }), [])

  const logout = async () => {
    setBusy(true)
    try { await logoutUser(); navigate('/', { replace: true }) } catch (e) { console.error(e); setBusy(false) }
  }

  if (user === null) {
    return (
      <div className="kd">
        <PageHead eyebrow="Профил" title="Хуш омадед ба Хирад" />
        <Empty icon="user" title="Ба ҳисоби худ ворид шавед" text="Китобҳои харидашуда, писандидаҳо ва давоми мутолиа дар ҳамаи дастгоҳҳо бо шумо мемонанд."
          action={<div style={{ display: 'flex', gap: 10 }}><Link to="/login" className="kd-btn">Воридшавӣ</Link><Link to="/register" className="kd-btn ghost">Бақайдгирӣ</Link></div>} />
      </div>
    )
  }
  if (user === undefined || data === null) {
    return <div className="kd"><div className="kdp-grid"><div className="kd-skel" style={{ height: 380, borderRadius: 26 }} /><div className="kd-skel" style={{ height: 380, borderRadius: 26 }} /></div></div>
  }

  const name = data.nameUser || data.name || user.displayName || user.email?.split('@')[0] || 'Корбар'
  const email = data.emailUser || data.email || user.email || user.phoneNumber || ''
  const photo = data.imageUser || data.avatar || user.photoURL || ''
  const method = METHOD[data.registrationMethod] || data.registrationMethod || ''
  const stats = [
    { n: data.purchasedBooks?.length || 0, l: 'Харидашуда', to: '/my-books', icon: 'book' },
    { n: data.favoriteBooks?.length || 0, l: 'Писандида', to: '/favorites', icon: 'heart' },
    { n: data.bookmarks?.length || 0, l: 'Нигоҳдошта', to: '/bookmarks', icon: 'mark' },
    { n: new Set((data.readingHistory || []).map((h) => (typeof h === 'string' ? h : h?.bookId)).filter(Boolean)).size, l: 'Хондашуда', to: '/my-books?tab=history', icon: 'book' }
  ]
  const progress = last && last.progress > 0 && last.progress <= 100 ? Math.round(last.progress) : null
  const days = sub?.active && sub.endDate ? Math.max(0, Math.ceil((sub.endDate.getTime() - Date.now()) / 86400000)) : 0

  return (
    <div className="kd">
      <PageHead eyebrow="Профил" title={`Салом, ${name.split(' ')[0]}!`} sub="Ҳисоб, китобхона ва обунаи шумо дар як ҷо." />
      <div className="kdp-grid">
        <aside className="kd-panel kdp-card">
          <Avatar name={name} image={photo} size={112} hue={hueOf(name)} />
          <h2>{name}</h2>
          {email && <p>{email}</p>}
          {method && <span className="kdp-method">Воридшавӣ бо {method}</span>}
          <div className="kdp-links">
            <Link to="/notifications"><Ico n="bell" />Огоҳиномаҳо</Link>
            <Link to="/contact"><Ico n="mail" />Тамос бо мо</Link>
            <Link to="/oferta"><Ico n="book" />Оферта</Link>
            <Link to="/privacy"><Ico n="check" />Махфият</Link>
          </div>
          {confirmOut ? (
            <div className="kdp-out">
              <span>Аз ҳисоб мебароед?</span>
              <button type="button" className="kd-btn sm" onClick={logout} disabled={busy}>{busy ? '…' : 'Ҳа, баромадан'}</button>
              <button type="button" className="kd-btn sm ghost" onClick={() => setConfirmOut(false)}>Не</button>
            </div>
          ) : (
            <button type="button" className="kdp-logout" onClick={() => setConfirmOut(true)}><Ico n="logout" />Баромадан</button>
          )}
        </aside>

        <div className="kdp-main">
          <div className="kdp-stats">
            {stats.map((s) => (
              <Link key={s.l} to={s.to} className="kdp-stat"><Ico n={s.icon} /><b>{s.n}</b><span>{s.l}</span></Link>
            ))}
          </div>

          {last && (
            <Link to={`/book/${last.book.id}`} className="kdp-continue">
              <Cover book={last.book} />
              <div>
                <span className="kd-eyebrow">Хонданро давом диҳед</span>
                <h3>{last.book.title || 'Бе ном'}</h3>
                <p>{last.book.author}</p>
                {progress != null && <div className="kdp-bar"><span style={{ width: `${progress}%` }} /><em>{progress}%</em></div>}
              </div>
              <span className="kd-btn sm">Идома</span>
            </Link>
          )}

          <section className={`kdp-sub ${sub?.active ? 'on' : ''}`}>
            <div>
              <span className="kd-eyebrow">Обуна</span>
              {sub?.active ? (
                <><h3>Фаъол · {PLANS.find((p) => p.id === sub.plan)?.title || ''}</h3><p>{days} рӯз боқӣ{sub.endDate ? ` — то ${fmt(sub.endDate)}` : ''}</p></>
              ) : (
                <><h3>Ҳамаи китобҳо бо як обуна</h3><p>Аз {Math.min(...PLANS.map((p) => p.perMonth))} смн дар як моҳ — бе харидани ҳар китоб алоҳида.</p></>
              )}
            </div>
            <Link to="/subscription" className={`kd-btn ${sub?.active ? 'ghost' : ''}`}>{sub?.active ? 'Тафсилот' : 'Интихоби тариф'}</Link>
          </section>
        </div>
      </div>
    </div>
  )
}

export default DesktopProfile
