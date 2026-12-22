import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import '@fontsource-variable/literata/index.css'
import '@fontsource-variable/literata/wght-italic.css'
import '../styles/DesktopHome.css'
import { auth } from '../firebase/config'
import { getAllBooks, getBookById } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBanners } from '../firebase/services/bannersService'
import { getAllAuthors } from '../firebase/services/authorsService'
import { getAllStories } from '../firebase/services/storiesService'
import StoriesViewer from '../components/StoriesViewer'
import { isFreeBook, getPriceInfo } from '../lib/pricing'
import { PLANS } from '../lib/plans'
import { openTelegram } from '../lib/telegram'
import { readingHistory, fetchAllCloudProgress, rememberLocally, pullAllCloudAudio } from '../lib/readingProgress'
import { bookCategories, isAudioBook } from './MobileHome'

// Саҳифаи асосии компютер: «китобхонаи гарм». Версияи мобилӣ алоҳида аст (MobileHome).

const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.khirad.ebooks'
const deadUrl = (url) => String(url || '').includes('firebasestorage.googleapis.com')
const hasCover = (b) => Boolean(b?.cover) && b.cover !== '/api/placeholder/120/180' && !deadUrl(b.cover)
const byReads = (a, b) => ((Number(b.reads) || 0) - (Number(a.reads) || 0)) || ((Number(b.rating) || 0) - (Number(a.rating) || 0))
// Китобҳои бо муқова аввал (муқоваҳои Firebase Storage ҳоло кушода намешаванд)
const coverFirst = (a, b) => (hasCover(b) - hasCover(a)) || byReads(a, b)
const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, t.lastIndexOf(' ', n) > n * 0.6 ? t.lastIndexOf(' ', n) : n)}…` : t
}
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е')
const plural = (n, word) => `${n} ${word}`
const CAT_TONES = ['#2F6A5D', '#8A5A2B', '#3E4C7A', '#7A3E55', '#A86F18', '#4F6B3A', '#355F78', '#6B4E8A']

const I = {
  search: <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  play: <svg viewBox="0 0 24 24" className="fill"><path d="M8 5v14l11-7z" /></svg>,
  book: <svg viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" /></svg>,
  head: <svg viewBox="0 0 24 24"><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z" /></svg>,
  wifi: <svg viewBox="0 0 24 24"><path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0" /><circle cx="12" cy="19.5" r="1" /></svg>,
  phone: <svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg>,
  shield: <svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>,
  gift: <svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 4 9 8 12 8zm0 0s1.5-5 4.5-4S15 8 12 8z" /></svg>,
  left: <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg>,
  right: <svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg>,
  send: <svg viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
}

const Cover = ({ book, className = '' }) => (
  <div className={`dh-cv ${className}`}>
    {hasCover(book)
      ? <img src={book.cover} alt={book.title || ''} loading="lazy" />
      : <div className="dh-cv-ph"><span>{String(book?.title || '?').slice(0, 1)}</span></div>}
    {isAudioBook(book) && <span className="dh-cv-au" title="Аудиокитоб">{I.head}</span>}
  </div>
)

const Price = ({ book }) => {
  if (isFreeBook(book)) return <span className="dh-pr free">Ройгон</span>
  const info = getPriceInfo(book)
  return <span className="dh-pr">{info.onSale && <s>{info.original}</s>}{info.final} смн</span>
}

const BookCard = ({ book }) => (
  <Link to={`/book/${book.id}`} className="dh-card">
    <Cover book={book} />
    <h4>{book.title || 'Бе ном'}</h4>
    {book.author && <p>{book.author}</p>}
    <Price book={book} />
  </Link>
)

// Рафи китобҳо бо тугмаҳои ← →
const Shelf = ({ eyebrow, title, to, more, books }) => {
  const rowRef = useRef(null)
  const scroll = (dir) => rowRef.current?.scrollBy({ left: dir * rowRef.current.clientWidth * 0.8, behavior: 'smooth' })
  if (!books.length) return null
  return (
    <section className="dh-block">
      <div className="dh-sh">
        <div>{eyebrow && <span className="dh-eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>
        <div className="dh-sh-r">
          {to && <Link to={to} className="dh-more">{more || 'Ҳама'} →</Link>}
          {books.length > 6 && (
            <>
              <button type="button" className="dh-arrow" onClick={() => scroll(-1)} aria-label="Ба чап">{I.left}</button>
              <button type="button" className="dh-arrow" onClick={() => scroll(1)} aria-label="Ба рост">{I.right}</button>
            </>
          )}
        </div>
      </div>
      <div className="dh-row" ref={rowRef}>
        {books.map((b) => <BookCard key={b.id} book={b} />)}
      </div>
    </section>
  )
}

// Ҷустуҷӯи калон дар баннер: натиҷаҳо фавран аз рӯйхати китобҳо
const HeroSearch = ({ books }) => {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const results = useMemo(() => {
    const n = norm(q.trim())
    if (n.length < 2) return []
    return books.filter((b) => norm(b.title).includes(n) || norm(b.author).includes(n)).sort(byReads).slice(0, 6)
  }, [q, books])
  const submit = (e) => {
    e.preventDefault()
    if (results[0]) navigate(`/book/${results[0].id}`)
  }
  return (
    <form className="dh-search" onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      {I.search}
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        placeholder="Номи китоб ё муаллиф, масалан: «Гурги даштӣ»"
        aria-label="Ҷустуҷӯи китоб"
      />
      <button type="submit" className="dh-btn">Ҷустан</button>
      {open && q.trim().length >= 2 && (
        <div className="dh-search-res">
          {results.length === 0 && <p className="dh-search-empty">Чизе ёфт нашуд</p>}
          {results.map((b) => (
            <Link key={b.id} to={`/book/${b.id}`} className="dh-search-item">
              <Cover book={b} />
              <div><b>{b.title}</b><small>{b.author}</small></div>
              <Price book={b} />
            </Link>
          ))}
        </div>
      )}
    </form>
  )
}

const ContinueCard = ({ item }) => {
  const { book, entry } = item
  const audio = entry.kind === 'audio'
  const tracks = Array.isArray(book.audioTracks) ? book.audioTracks : []
  const chapter = audio ? tracks.findIndex((t) => String(t.id) === String(entry.trackId)) + 1 : 0
  const percent = audio
    ? (chapter > 0 && tracks.length ? Math.round((chapter / tracks.length) * 100) : 0)
    : Math.round((Math.min(entry.page, entry.total) / entry.total) * 100)
  const label = audio
    ? (chapter > 0 ? `Боби ${chapter} аз ${tracks.length}` : 'Аудиокитоб')
    : `Саҳифаи ${entry.page} аз ${entry.total}`
  return (
    <section className="dh-block">
      <div className="dh-continue">
        <Link to={`/book/${book.id}`}><Cover book={book} /></Link>
        <div className="dh-continue-b">
          <span className="dh-eyebrow">Хониши шумо</span>
          <h3>{book.title}</h3>
          <p>{book.author}{book.author ? ' · ' : ''}{label}</p>
          <div className="dh-prog"><i style={{ width: `${Math.max(4, percent)}%` }} /></div>
          <small>{percent}% {audio ? 'гӯш карда шуд' : 'хонда шуд'}</small>
        </div>
        <div className="dh-continue-a">
          {audio
            ? <Link to={`/book/${book.id}`} className="dh-btn">{I.head} Давом додан</Link>
            : <Link to={`/book/${book.id}/read`} className="dh-btn">{I.book} Давом додан</Link>}
          <Link to={`/book/${book.id}`} className="dh-btn ghost">Дар бораи китоб</Link>
        </div>
      </div>
    </section>
  )
}

const WAVE = Array.from({ length: 44 }, (_, i) => 16 + Math.round(Math.abs(Math.sin(i * 1.7) * 26 + Math.cos(i * 0.6) * 10)))

const DesktopHome = () => {
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [authors, setAuthors] = useState([])
  const [banners, setBanners] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [history, setHistory] = useState(() => readingHistory())
  const [heroIndex, setHeroIndex] = useState(0)
  const [stories, setStories] = useState([])
  const [storyIndex, setStoryIndex] = useState(null)
  const [viewedStories, setViewedStories] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('khirad-viewed-stories') || '[]')) } catch { return new Set() }
  })
  const markStoryViewed = (id) => {
    setViewedStories((prev) => {
      const next = new Set(prev)
      next.add(id)
      try { localStorage.setItem('khirad-viewed-stories', JSON.stringify([...next])) } catch { /* холӣ */ }
      return next
    })
  }

  useEffect(() => {
    let cancelled = false
    getAllStories().then((list) => { if (!cancelled && Array.isArray(list)) setStories(list) }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [booksRes, catsRes, bannersRes, authorsRes] = await Promise.allSettled([
        getAllBooks(), getAllCategories(), getAllBanners(), getAllAuthors()
      ])
      if (cancelled) return
      const all = booksRes.status === 'fulfilled' && Array.isArray(booksRes.value) ? booksRes.value : []
      setBooks(all)
      setCategories(catsRes.status === 'fulfilled' ? catsRes.value || [] : [])
      setAuthors(authorsRes.status === 'fulfilled' && Array.isArray(authorsRes.value) ? authorsRes.value : [])
      setFailed(booksRes.status === 'rejected' || (all.length === 0 && !navigator.onLine))
      setLoading(false)
      const list = bannersRes.status === 'fulfilled' ? bannersRes.value || [] : []
      const resolved = await Promise.all(list.map(async (bn) => {
        if (!bn?.bookId) return null
        const found = all.find((b) => b.id === bn.bookId)
        if (found) return found
        try { return await getBookById(bn.bookId) } catch { return null }
      }))
      if (!cancelled) setBanners(resolved.filter(hasCover))
    }
    load()
    return () => { cancelled = true }
  }, [])

  // Давоми хониш аз ҳисоб (барномаи Android ё дастгоҳи дигар)
  useEffect(() => {
    let cancelled = false
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return
      try {
        const [cloud, audioChanged] = await Promise.all([fetchAllCloudProgress(user.uid), pullAllCloudAudio(user.uid)])
        if (cancelled || (cloud.length === 0 && !audioChanged)) return
        cloud.filter((p) => !p.finished).forEach(rememberLocally)
        setHistory(readingHistory())
      } catch { /* холӣ */ }
    })
    return () => { cancelled = true; unsub() }
  }, [])

  const popular = useMemo(() => [...books].sort(coverFirst), [books])
  const audioAll = useMemo(() => books.filter(isAudioBook).sort(coverFirst), [books])
  const freeAll = useMemo(() => books.filter(isFreeBook).sort(coverFirst), [books])
  const authorCount = useMemo(() => new Set(books.map((b) => String(b.author || '').trim()).filter(Boolean)).size, [books])

  const heroBooks = useMemo(() => {
    const src = banners.length >= 3 ? banners : [...banners, ...popular.filter((b) => hasCover(b) && !banners.includes(b))]
    return src.slice(0, 5)
  }, [banners, popular])

  useEffect(() => {
    if (heroBooks.length < 2) return
    const t = setInterval(() => setHeroIndex((i) => (i + 1) % heroBooks.length), 6000)
    return () => clearInterval(t)
  }, [heroBooks.length])

  const continueItem = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]))
    return history
      .map((entry) => ({ entry, book: byId.get(entry.bookId) }))
      .find(({ book, entry }) => book && (entry.kind === 'audio' || (entry.total > 0 && entry.page < entry.total))) || null
  }, [books, history])

  const shelves = useMemo(() => {
    const order = categories.map((c) => String(c.name || c.categoryName || '').trim()).filter(Boolean)
    const names = [...new Set([...order, ...books.flatMap(bookCategories)])]
    return names
      .map((name) => ({ name, books: books.filter((b) => bookCategories(b).includes(name)).sort(byReads) }))
      .filter((s) => s.books.length > 0)
  }, [books, categories])

  const topCats = useMemo(() => [...shelves].sort((a, b) => b.books.length - a.books.length).slice(0, 8), [shelves])

  // Китоби ҳафта: китоби пулакии бештар хондашуда бо тавсиф (ҳар ҳафта дигар мешавад)
  const featured = useMemo(() => {
    const pool = popular.filter((b) => hasCover(b) && !isFreeBook(b) && String(b.description || '').length > 80).slice(0, 8)
    if (!pool.length) return null
    const week = Math.floor(Date.now() / (7 * 24 * 3600 * 1000))
    return pool[week % pool.length]
  }, [popular])

  const topAuthors = useMemo(() => {
    const stats = new Map()
    books.forEach((b) => {
      const name = String(b.author || '').trim()
      if (!name) return
      const st = stats.get(name) || { count: 0, reads: 0 }
      st.count += 1
      st.reads += Number(b.reads) || 0
      stats.set(name, st)
    })
    const images = new Map(authors.map((a) => [String(a.name || '').trim(), a.image]))
    return [...stats.entries()]
      .map(([name, st]) => ({ name, ...st, image: deadUrl(images.get(name)) ? '' : images.get(name) || '' }))
      .sort((a, b) => (Boolean(b.image) - Boolean(a.image)) || (b.reads - a.reads) || (b.count - a.count))
      .slice(0, 6)
  }, [books, authors])

  if (loading) {
    return (
      <div className="dh">
        <div className="dh-hero dh-skel" />
        <div className="dh-block"><div className="dh-skel dh-skel-t" /><div className="dh-row">{Array.from({ length: 6 }, (_, k) => <div key={k} className="dh-skel dh-skel-c" />)}</div></div>
      </div>
    )
  }

  const hi = heroBooks.length ? heroIndex % heroBooks.length : 0
  const fan = heroBooks.length ? [0, 1, 2, 3, 4].map((k) => heroBooks[(hi + k) % heroBooks.length]).slice(0, Math.min(5, heroBooks.length)) : []
  const nowAudio = audioAll.find(hasCover)
  const mainAudio = audioAll[0]
  const bestPlan = PLANS.find((p) => p.best) || PLANS[PLANS.length - 1]

  return (
    <div className="dh">
      {/* ── Баннер ── */}
      <section className="dh-hero">
        <div className="dh-hero-t">
          <span className="dh-eyebrow light">Китобхонаи рақамии тоҷикӣ</span>
          <h1>Ҳар китоб —<br /><em>як ҷаҳони нав</em></h1>
          <p className="dh-lead">
            {plural(books.length, 'китоб')}{audioAll.length ? ` ва ${plural(audioAll.length, 'аудиокитоб')}` : ''} бо забони тоҷикӣ.
            Дар браузер хонед, дар роҳ гӯш кунед ва дар телефон аз ҳамон ҷо давом диҳед.
          </p>
          <HeroSearch books={books} />
          <div className="dh-tags">
            <span>Маъмул:</span>
            {topCats.slice(0, 3).map((c) => <Link key={c.name} to={`/books?category=${encodeURIComponent(c.name)}`}>{c.name}</Link>)}
            {audioAll.length > 0 && <Link to="/books?format=audio">Аудиокитобҳо</Link>}
            {freeAll.length > 0 && <Link to="/books?format=free">Ройгон</Link>}
          </div>
        </div>
        {fan.length > 0 && (
          <div className="dh-hero-art">
            <div className="dh-glow" />
            <Link to={`/book/${fan[0].id}`} className="dh-stack" aria-label={fan[0].title}>
              {fan.map((b, i) => <img key={b.id} src={b.cover} alt="" className={`s${i}`} />)}
            </Link>
            {nowAudio && (
              <Link to={`/book/${nowAudio.id}`} className="dh-float f1">
                <b>{I.head}</b>
                <div><small>Аудиокитоби маъмул</small><strong>{clip(nowAudio.title, 26)}</strong><i className="dh-wave">{Array.from({ length: 14 }, (_, k) => <u key={k} />)}</i></div>
              </Link>
            )}
            {freeAll.length > 0 && (
              <div className="dh-float f2">
                <strong>{freeAll.length}</strong><div><small>китоб</small><span>ройгон</span></div>
              </div>
            )}
            {heroBooks.length > 1 && (
              <div className="dh-dots">
                {heroBooks.map((b, i) => <button key={b.id} type="button" className={i === hi ? 'on' : ''} onClick={() => setHeroIndex(i)} aria-label={`Китоби ${i + 1}`} />)}
              </div>
            )}
          </div>
        )}
        <div className="dh-stats">
          <div><b>{books.length}</b><span>китоб</span></div>
          <div><b>{audioAll.length}</b><span>аудиокитоб</span></div>
          <div><b>{authorCount}</b><span>муаллиф</span></div>
          <div><b>{freeAll.length}</b><span>китоби ройгон</span></div>
        </div>
      </section>

      {failed && <p className="dh-error">Китобҳо бор нашуданд. Пайвасти интернетро санҷед ва саҳифаро нав кунед.</p>}

      {stories.length > 0 && (
        <section className="dh-stories" aria-label="Навигариҳо">
          <span className="dh-eyebrow">Навигариҳо</span>
          <div className="dh-stories-row">
            {stories.map((st, i) => (
              <button key={st.id} type="button" className={`dh-story ${viewedStories.has(st.id) ? 'seen' : ''}`} onClick={() => setStoryIndex(i)}>
                <span className="dh-story-ring"><span>{st.image ? <img src={st.image} alt="" loading="lazy" /> : I.book}</span></span>
                <small>{st.title || 'Навигарӣ'}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      {continueItem && <ContinueCard item={continueItem} />}

      <Shelf eyebrow="Интихоби хонандагон" title="Бештар хондашудаҳо" to="/books" more="Ҳамаи китобҳо" books={popular.slice(0, 14)} />

      {/* ── Дастаҳо ── */}
      {topCats.length > 1 && (
        <section className="dh-block">
          <div className="dh-sh"><div><span className="dh-eyebrow">Ба ҳар табъ</span><h2>Дастаҳо</h2></div><div className="dh-sh-r"><Link to="/categories" className="dh-more">Ҳамаи дастаҳо →</Link></div></div>
          <div className="dh-cats">
            {topCats.map((c, i) => (
              <Link key={c.name} to={`/books?category=${encodeURIComponent(c.name)}`} className="dh-cat" style={{ '--c': CAT_TONES[i % CAT_TONES.length] }}>
                <span>{c.name}</span>
                <small>{plural(c.books.length, 'китоб')}</small>
                <div className="dh-cat-covers">
                  {c.books.filter(hasCover).slice(0, 3).map((b) => <img key={b.id} src={b.cover} alt="" loading="lazy" />)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Китоби ҳафта ── */}
      {featured && (
        <section className="dh-feature">
          <Link to={`/book/${featured.id}`} className="dh-feat-cover"><img src={featured.cover} alt={featured.title} loading="lazy" /></Link>
          <div className="dh-feat-t">
            <span className="dh-eyebrow gold">Китоби ҳафта</span>
            <h2>{featured.title}</h2>
            {featured.author && <p className="dh-by">{featured.author}</p>}
            <blockquote>{clip(featured.description, 260)}</blockquote>
            <div className="dh-feat-a">
              <Link to={`/book/${featured.id}`} className="dh-btn light">Маълумоти бештар</Link>
              <span className="dh-feat-p">{isFreeBook(featured) ? 'Ройгон' : `${getPriceInfo(featured).final} смн`}</span>
            </div>
          </div>
        </section>
      )}

      <Shelf eyebrow="Барои ҳама дастрас" title="Китобҳои ройгон" to="/books?format=free" more={`Ҳама ${freeAll.length}`} books={freeAll.slice(0, 14)} />

      {/* ── Аудиокитобҳо ── */}
      {mainAudio && (
        <section className="dh-audio">
          <div className="dh-sh light">
            <div><span className="dh-eyebrow light">Барои роҳ ва истироҳат</span><h2>Аудиокитобҳо</h2></div>
            <div className="dh-sh-r"><Link to="/books?format=audio" className="dh-more">Ҳама {audioAll.length} →</Link></div>
          </div>
          <div className="dh-aud-grid">
            <Link to={`/book/${mainAudio.id}`} className="dh-player">
              <Cover book={mainAudio} />
              <div className="dh-pl-b">
                <small>{[mainAudio.audioTracks?.length ? `${mainAudio.audioTracks.length} боб` : '', mainAudio.duration].filter(Boolean).join(' · ') || 'Аудиокитоб'}</small>
                <h3>{mainAudio.title}</h3>
                <p>{mainAudio.author}{mainAudio.narrator ? ` · Сапти овоз: ${mainAudio.narrator}` : ''}</p>
                <div className="dh-bars" aria-hidden="true">{WAVE.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
                <div className="dh-pl-c"><span className="dh-play">{I.play}</span><span>Гӯш кардан</span></div>
              </div>
            </Link>
            <div className="dh-aud-list">
              {audioAll.slice(1, 5).map((b) => (
                <Link key={b.id} to={`/book/${b.id}`} className="dh-ai">
                  <Cover book={b} />
                  <div><h4>{b.title}</h4><p>{b.author}</p></div>
                  <span className="dh-mini">{I.play}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Муаллифон ── */}
      {topAuthors.length > 0 && (
        <section className="dh-block">
          <div className="dh-sh"><div><span className="dh-eyebrow">Ҳамроҳи онҳо фикр кунед</span><h2>Муаллифони маъмул</h2></div><div className="dh-sh-r"><Link to="/authors" className="dh-more">Ҳамаи муаллифон →</Link></div></div>
          <div className="dh-authors">
            {topAuthors.map((a, i) => (
              <Link key={a.name} to={`/books?author=${encodeURIComponent(a.name)}`} className="dh-au">
                <span className="dh-ava" style={{ '--h': i * 55 }}>
                  {a.image ? <img src={a.image} alt="" loading="lazy" /> : a.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}
                </span>
                <b>{a.name}</b>
                <small>{plural(a.count, 'китоб')}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Обуна ── */}
      <section className="dh-block">
        <div className="dh-sub">
          <div className="dh-sub-t">
            <span className="dh-eyebrow light">Обунаи Хирад</span>
            <h2>Ҳамаи китобҳо —<br />бо як обуна</h2>
            <ul>
              <li>{I.book} Ҳамаи китобҳо ва аудиокитобҳо</li>
              <li>{I.wifi} Хондан бе интернет дар барнома</li>
              <li>{I.phone} Сайт ва барнома дар як ҳисоб</li>
              <li>{I.shield} Пардохт бо корт, СБП ё Telegram</li>
            </ul>
          </div>
          <div className="dh-plans">
            {PLANS.map((p) => (
              <Link key={p.id} to="/subscription" className={`dh-plan ${p.id === bestPlan.id ? 'best' : ''}`}>
                {p.id === bestPlan.id && <em>Беҳтарин</em>}
                <small>{p.title}</small>
                <b>{p.price}<span> смн</span></b>
                <p>{p.months > 1 ? `≈ ${String(p.perMonth).replace('.', ',')} смн дар як моҳ` : 'Барои шинос шудан'}</p>
                {p.note && <p className="dh-plan-note">{I.gift} {p.note.replace(' дар боло', '')}</p>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Барнома ── */}
      <section className="dh-block">
        <div className="dh-app">
          <div>
            <h3>Хирад дар кисаи шумо</h3>
            <p>Барномаи Android: хондан бе интернет, аудиокитобҳо ва давоми хониш дар ҳама дастгоҳҳо бо як ҳисоб.</p>
          </div>
          <div className="dh-app-r">
            <a href={PLAY_URL} target="_blank" rel="noopener noreferrer" className="dh-btn">{I.phone} Google Play</a>
            <button type="button" className="dh-btn ghost" onClick={() => openTelegram('khirad_auth_bot')}>{I.send} Telegram-бот</button>
          </div>
        </div>
      </section>
      {storyIndex !== null && stories.length > 0 && (
        <StoriesViewer
          stories={stories}
          currentStoryIndex={storyIndex}
          onClose={() => setStoryIndex(null)}
          onStoryViewed={markStoryViewed}
          onStoryChange={setStoryIndex}
        />
      )}
    </div>
  )
}

export default DesktopHome
