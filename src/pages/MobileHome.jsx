import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getAllBooks, getBookById } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBanners } from '../firebase/services/bannersService'
import { getAllStories } from '../firebase/services/storiesService'
import { getAllAuthors } from '../firebase/services/authorsService'
import StoriesViewer from '../components/StoriesViewer'
import '../styles/MobileHome.css'
import '../styles/MobileNotifications.css'
import useUnreadNotifications from '../hooks/useUnreadNotifications'
import { readingHistory } from '../lib/readingProgress'

// Саҳифаи асосии мобилӣ: ҳамчун экрани асосии барнома сохта шудааст

export const bookCategories = (book) => {
  const raw = book.category ?? book.categoryName ?? ''
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(Boolean).map((c) => String(c).trim())
}

export const isAudioBook = (book) =>
  Boolean(book?.narrator || book?.audioTracks?.length > 0 || book?.type === 'audio')

const isFreeBook = (book) => !(Number(book?.price) > 0)
const byReads = (a, b) => ((Number(b.reads) || 0) - (Number(a.reads) || 0)) || ((Number(b.rating) || 0) - (Number(a.rating) || 0))

const hasCover = (book) => book?.cover && book.cover !== '/api/placeholder/120/180'

const Icon = {
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
    </svg>
  ),
  bell: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  ),
  headphones: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
      <path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" />
    </svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
  ),
  book: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
    </svg>
  )
}

export const Cover = ({ book, className = '' }) => {
  const [broken, setBroken] = useState(false)
  const showImage = hasCover(book) && !broken
  return (
    <div className={`mh-cover ${className}`}>
      {showImage ? (
        <img src={book.cover} alt={book.title || ''} loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        <div className="mh-cover-empty">
          {Icon.book}
          <span>{book?.title || 'Китоб'}</span>
        </div>
      )}
      {isAudioBook(book) && <span className="mh-cover-badge" aria-label="Аудиокитоб">{Icon.headphones}</span>}
    </div>
  )
}

export const PriceTag = ({ price }) => {
  const value = Number(price)
  if (!price || Number.isNaN(value) || value <= 0) return <span className="mh-price mh-price-free">Ройгон</span>
  return <span className="mh-price">{value} смн</span>
}

export const BookCard = ({ book }) => (
  <Link to={`/book/${book.id}`} className="mh-book">
    <Cover book={book} />
    <div className="mh-book-title">{book.title || 'Бе ном'}</div>
    <div className="mh-book-author">{book.author || 'Муаллиф номаълум'}</div>
    <div className="mh-book-meta">
      <PriceTag price={book.price} />
      {Number(book.rating) > 0 && (
        <span className="mh-rating">{Icon.star}{Number(book.rating).toFixed(1)}</span>
      )}
    </div>
  </Link>
)

const QUICK_LINKS = [
  {
    to: '/books', label: 'Китобҳо', tone: 'green',
    icon: <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5z" />
  },
  {
    to: '/books?format=audio', label: 'Аудио', tone: 'gold',
    icon: <><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" /></>
  },
  {
    to: '/categories', label: 'Категорияҳо', tone: 'blue',
    icon: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>
  },
  {
    to: '/authors', label: 'Муаллифон', tone: 'rose',
    icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>
  }
]

const QuickLinks = () => (
  <nav className="mh-quick" aria-label="Бахшҳо">
    {QUICK_LINKS.map((q) => (
      <Link key={q.to} to={q.to} className={`mh-quick-item tone-${q.tone}`}>
        <span className="mh-quick-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{q.icon}</svg>
        </span>
        <span className="mh-quick-label">{q.label}</span>
      </Link>
    ))}
  </nav>
)

const authorInitials = (name) =>
  String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

const AuthorAvatar = ({ author }) => {
  const [broken, setBroken] = useState(false)
  const [loaded, setLoaded] = useState(false)
  return (
    <span className="mh-author-img">
      {!loaded && <span className="mh-author-initials">{authorInitials(author.name)}</span>}
      {author.image && !broken && (
        <img
          src={author.image}
          alt=""
          loading="lazy"
          decoding="async"
          className={loaded ? 'is-loaded' : ''}
          onLoad={() => setLoaded(true)}
          onError={() => setBroken(true)}
        />
      )}
    </span>
  )
}

const AuthorsShelf = ({ authors }) => (
  <section className="mh-section">
    <div className="mh-section-head">
      <h2>Муаллифон</h2>
      <Link to="/authors" className="mh-more">Ҳама {Icon.chevron}</Link>
    </div>
    <div className="mh-authors">
      {authors.map((a) => (
        <Link key={a.name} to={`/books?author=${encodeURIComponent(a.name)}`} className="mh-author">
          <AuthorAvatar author={a} />
          <span className="mh-author-name">{a.name}</span>
          <span className="mh-author-count">{a.count} китоб</span>
        </Link>
      ))}
    </div>
  </section>
)

const Shelf = ({ title, books, moreLink }) => (
  <section className="mh-section">
    <div className="mh-section-head">
      <h2>{title}</h2>
      {moreLink && (
        <Link to={moreLink} className="mh-more">Ҳама {Icon.chevron}</Link>
      )}
    </div>
    <div className="mh-shelf">
      {books.map((book) => <BookCard key={book.id} book={book} />)}
    </div>
  </section>
)

/** «Давоми хониш»: китобҳое, ки корбар дар ин браузер оғоз кардааст */
const ContinueShelf = ({ items }) => (
  <section className="mh-section">
    <div className="mh-section-head">
      <h2>Давоми хониш</h2>
    </div>
    <div className="mh-continue">
      {items.map(({ book, entry }) => {
        const audio = entry.kind === 'audio'
        const tracks = Array.isArray(book.audioTracks) ? book.audioTracks : []
        const chapter = audio ? tracks.findIndex((t) => String(t.id) === String(entry.trackId)) + 1 : 0
        const percent = audio
          ? (chapter > 0 && tracks.length ? Math.round((chapter / tracks.length) * 100) : 0)
          : Math.round((Math.min(entry.page, entry.total) / entry.total) * 100)
        const label = audio
          ? (chapter > 0 ? `Боби ${chapter} аз ${tracks.length}` : 'Аудио')
          : `Саҳ. ${entry.page} аз ${entry.total}`
        return (
          <Link
            key={book.id}
            to={audio ? `/book/${book.id}` : `/book/${book.id}/read`}
            className="mh-continue-card"
          >
            <Cover book={book} className="mh-continue-cover" />
            <div className="mh-continue-body">
              <span className="mh-continue-title">{book.title || 'Бе ном'}</span>
              <span className="mh-continue-meta">
                {audio ? Icon.headphones : Icon.book}
                {label}
              </span>
              <span className="mh-continue-bar" aria-hidden="true">
                <span style={{ width: `${Math.max(4, percent)}%` }} />
              </span>
            </div>
          </Link>
        )
      })}
    </div>
  </section>
)

const FeaturedCarousel = ({ books }) => {
  const trackRef = useRef(null)
  const [active, setActive] = useState(0)
  const pausedRef = useRef(false)

  // Ҳангоми ворақзанӣ нуқтаи фаъолро муайян мекунем
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onScroll = () => {
      const index = Math.round(track.scrollLeft / track.clientWidth)
      setActive(Math.max(0, Math.min(books.length - 1, index)))
    }
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => track.removeEventListener('scroll', onScroll)
  }, [books.length])

  // Ҳар 5 сония слайди навбатӣ, агар корбар даст нарасонда бошад
  useEffect(() => {
    if (books.length < 2) return
    const timer = setInterval(() => {
      const track = trackRef.current
      if (!track || pausedRef.current || document.hidden) return
      const next = (Math.round(track.scrollLeft / track.clientWidth) + 1) % books.length
      track.scrollTo({ left: next * track.clientWidth, behavior: 'smooth' })
    }, 5000)
    return () => clearInterval(timer)
  }, [books.length])

  if (books.length === 0) return null

  return (
    <section className="mh-featured">
      <div
        className="mh-featured-track"
        ref={trackRef}
        onTouchStart={() => { pausedRef.current = true }}
        onTouchEnd={() => { setTimeout(() => { pausedRef.current = false }, 4000) }}
      >
        {books.map((book) => (
          <Link key={book.id} to={`/book/${book.id}`} className="mh-feature-card">
            <div className="mh-feature-frame">
              {hasCover(book) && (
                <img className="mh-feature-bg" src={book.cover} alt="" aria-hidden="true" onError={(e) => { e.currentTarget.style.display = 'none' }} />
              )}
              <div className="mh-feature-shade" />
              <div className="mh-feature-body">
                <span className="mh-feature-kicker">{isAudioBook(book) ? 'Аудиокитоб' : 'Тавсия медиҳем'}</span>
                <h3>{book.title || 'Бе ном'}</h3>
                <p>{book.author || ''}</p>
                <span className="mh-feature-cta">{isAudioBook(book) ? 'Гӯш кардан' : 'Хондан'}</span>
              </div>
              <Cover book={book} className="mh-feature-cover" />
            </div>
          </Link>
        ))}
      </div>
      {books.length > 1 && (
        <div className="mh-dots" aria-hidden="true">
          {books.map((b, i) => <span key={b.id} className={i === active ? 'on' : ''} />)}
        </div>
      )}
    </section>
  )
}

const SkeletonHome = () => (
  <div className="mh-skeleton" aria-busy="true" aria-label="Боргирӣ">
    <div className="mh-sk mh-sk-feature" />
    <div className="mh-sk-row">
      {[0, 1, 2, 3].map((i) => <div key={i} className="mh-sk mh-sk-chip" />)}
    </div>
    {[0, 1].map((s) => (
      <div key={s} className="mh-section">
        <div className="mh-sk mh-sk-title" />
        <div className="mh-sk-row">
          {[0, 1, 2].map((i) => (
            <div key={i} className="mh-sk-book">
              <div className="mh-sk mh-sk-cover" />
              <div className="mh-sk mh-sk-line" />
              <div className="mh-sk mh-sk-line short" />
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
)

const MobileHome = () => {
  const navigate = useNavigate()
  const unread = useUnreadNotifications()
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [authors, setAuthors] = useState([])
  const [featured, setFeatured] = useState([])
  const [stories, setStories] = useState([])
  const [storyIndex, setStoryIndex] = useState(null)
  const [viewedStories, setViewedStories] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('khirad-viewed-stories') || '[]')) } catch { return new Set() }
  })
  const [history] = useState(() => readingHistory())

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [booksRes, catsRes, bannersRes, storiesRes, authorsRes] = await Promise.allSettled([
        getAllBooks(), getAllCategories(), getAllBanners(), getAllStories(), getAllAuthors()
      ])
      if (cancelled) return
      const allBooks = booksRes.status === 'fulfilled' ? booksRes.value : []
      const cats = catsRes.status === 'fulfilled' ? catsRes.value : []
      const banners = bannersRes.status === 'fulfilled' ? bannersRes.value : []
      setBooks(allBooks)
      setCategories(cats)
      setStories(storiesRes.status === 'fulfilled' ? storiesRes.value : [])
      setAuthors(authorsRes.status === 'fulfilled' && Array.isArray(authorsRes.value) ? authorsRes.value : [])
      setFailed(booksRes.status === 'rejected')

      // Китобҳои баннер: аввал аз рӯйхат, баъд аз база
      const resolved = await Promise.all(banners.map(async (banner) => {
        const found = allBooks.find((b) => b.id === banner.bookId)
        if (found) return found
        try { return await getBookById(banner.bookId) } catch { return null }
      }))
      if (cancelled) return
      const featuredBooks = resolved.filter(Boolean)
      setFeatured(featuredBooks.length > 0
        ? featuredBooks
        : [...allBooks].filter(hasCover).sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0)).slice(0, 5))
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])


  // Полкаҳо аз рӯи категория (мисли барномаи Андроид): тартиби категорияҳо аз база,
  // баъд категорияҳое, ки танҳо дар китобҳо ҳастанд
  const shelves = useMemo(() => {
    const order = categories.map((c) => String(c.name || c.categoryName || '').trim()).filter(Boolean)
    const fromBooks = books.flatMap(bookCategories)
    const names = [...new Set([...order, ...fromBooks])]
    return names
      .map((name) => ({ id: name, name, books: books.filter((b) => bookCategories(b).includes(name)).sort(byReads) }))
      .filter((s) => s.books.length >= 3)
  }, [books, categories])

  const popular = useMemo(() => [...books].sort(byReads).slice(0, 12), [books])
  const audioAll = useMemo(() => books.filter(isAudioBook).sort(byReads), [books])
  const freeAll = useMemo(() => books.filter(isFreeBook).sort(byReads), [books])
  const newest = useMemo(
    () => [...books].sort((a, b) => (Number(b.createdAt?.seconds ?? Date.parse(b.createdAt) / 1000) || 0) - (Number(a.createdAt?.seconds ?? Date.parse(a.createdAt) / 1000) || 0)),
    [books]
  )

  // Давоми хониш: то 10 китоби охирин
  const continueItems = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]))
    return history
      .map((entry) => ({ entry, book: byId.get(entry.bookId) }))
      .filter(({ book, entry }) => book && (entry.kind === 'audio' || (entry.total > 0 && entry.page < entry.total)))
      .slice(0, 10)
  }, [books, history])

  // Тавсия барои шумо (мисли барномаи Андроид): муаллиф ва категорияи бештар хондашуда,
  // китобҳои нахонда; баъд китобҳои баландрейтинг
  const recommended = useMemo(() => {
    if (history.length === 0 || books.length === 0) return []
    const seen = new Set(history.map((h) => h.bookId))
    const readBooks = books.filter((b) => seen.has(b.id))
    const top = (values) => {
      const counts = new Map()
      values.filter(Boolean).forEach((v) => counts.set(v, (counts.get(v) || 0) + 1))
      return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    }
    const topAuthor = top(readBooks.map((b) => String(b.author || '').trim()))
    const topCategory = top(readBooks.flatMap(bookCategories))
    const unread = books.filter((b) => !seen.has(b.id))
    const matched = unread
      .filter((b) => (topAuthor && String(b.author || '').trim() === topAuthor) || (topCategory && bookCategories(b).includes(topCategory)))
      .sort(byReads)
    const fallback = [...unread].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || byReads(a, b))
    const out = []
    const ids = new Set()
    for (const b of [...matched, ...fallback]) {
      if (ids.has(b.id)) continue
      ids.add(b.id)
      out.push(b)
      if (out.length >= 12) break
    }
    return out
  }, [books, history])

  // Муаллифон: бештар хондашуда, аввал бо акс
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
      .map(([name, st]) => ({ name, ...st, image: images.get(name) || '' }))
      .sort((a, b) => (Boolean(b.image) - Boolean(a.image)) || (b.reads - a.reads) || (b.count - a.count))
      .slice(0, 15)
  }, [books, authors])

  const markStoryViewed = (id) => {
    setViewedStories((prev) => {
      const next = new Set(prev)
      next.add(id)
      try { localStorage.setItem('khirad-viewed-stories', JSON.stringify([...next])) } catch { /* холӣ */ }
      return next
    })
  }


  return (
    <div className="mobile-home">
      <header className="mh-appbar">
        <h1 className="mh-brand">Хирад</h1>
        <Link
          to="/notifications"
          className={`mh-icon-btn ${unread > 0 ? 'has-badge' : ''}`}
          aria-label={unread > 0 ? `Огоҳиҳо: ${unread} нав` : 'Огоҳиҳо'}
        >
          {Icon.bell}
          {unread > 0 && <span className="mh-bell-badge">{unread > 9 ? '9+' : unread}</span>}
        </Link>
      </header>

      <button type="button" className="mh-search" onClick={() => navigate('/search')}>
        {Icon.search}
        <span>Китоб, муаллиф ё жанр…</span>
      </button>

      {stories.length > 0 && (
        <div className="mh-stories" role="list">
          {stories.map((story, index) => (
            <button
              type="button"
              role="listitem"
              key={story.id}
              className={`mh-story ${viewedStories.has(story.id) ? 'seen' : ''}`}
              onClick={() => setStoryIndex(index)}
            >
              <span className="mh-story-ring">
                <span className="mh-story-img">
                  {story.image ? <img src={story.image} alt="" loading="lazy" /> : Icon.book}
                </span>
              </span>
              <span className="mh-story-title">{story.title || 'Сторис'}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <SkeletonHome />
      ) : (
        <>
          <FeaturedCarousel books={featured} />

          <QuickLinks />

          {continueItems.length > 0 && <ContinueShelf items={continueItems} />}
          {recommended.length > 0 && <Shelf title="Тавсия барои шумо" books={recommended} />}
          {popular.length > 0 && <Shelf title="Машҳуртарин китобҳо" books={popular} moreLink="/books" />}
          {audioAll.length > 0 && (
            <Shelf title="Аудиокитобҳо" books={audioAll.slice(0, 15)} moreLink="/books?format=audio" />
          )}
          {freeAll.length > 0 && (
            <Shelf title="Китобҳои ройгон" books={freeAll.slice(0, 15)} moreLink="/books?format=free" />
          )}
          {topAuthors.length > 0 && <AuthorsShelf authors={topAuthors} />}
          {shelves.map((s) => (
            <Shelf
              key={s.id}
              title={s.name}
              books={s.books.slice(0, 15)}
              moreLink={`/books?category=${encodeURIComponent(s.name)}`}
            />
          ))}
          {newest.length > 0 && <Shelf title="Ҳамаи китобҳо" books={newest.slice(0, 15)} moreLink="/books" />}

          {books.length === 0 && (
            <div className="mh-empty">
              {Icon.book}
              <h3>{failed ? 'Пайваст нашуд' : 'Ҳоло китоб нест'}</h3>
              <p>{failed ? 'Интернетро санҷед ва саҳифаро аз нав кушоед.' : 'Ба зудӣ китобҳои нав илова мешаванд.'}</p>
              {failed && <button type="button" onClick={() => window.location.reload()}>Аз нав кӯшиш</button>}
            </div>
          )}
        </>
      )}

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

export default MobileHome
