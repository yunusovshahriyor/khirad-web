import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getAllBooks, getBookById } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBanners } from '../firebase/services/bannersService'
import { getAllStories } from '../firebase/services/storiesService'
import { getUserById } from '../firebase/services/usersService'
import StoriesViewer from '../components/StoriesViewer'
import '../styles/MobileHome.css'

// Саҳифаи асосии мобилӣ: ҳамчун экрани асосии барнома сохта шудааст

const bookCategories = (book) => {
  const raw = book.category ?? book.categoryName ?? ''
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(Boolean).map((c) => String(c).trim())
}

const isAudioBook = (book) =>
  Boolean(book?.narrator || book?.audioTracks?.length > 0 || book?.type === 'audio')

const hasCover = (book) => book?.cover && book.cover !== '/api/placeholder/120/180'

const greetingByTime = () => {
  const h = new Date().getHours()
  if (h < 5) return 'Шаби хуш'
  if (h < 12) return 'Субҳ ба хайр'
  if (h < 18) return 'Рӯз ба хайр'
  return 'Шом ба хайр'
}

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
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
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

const Cover = ({ book, className = '' }) => (
  <div className={`mh-cover ${className}`}>
    {hasCover(book) ? (
      <img src={book.cover} alt={book.title || ''} loading="lazy" decoding="async" />
    ) : (
      <div className="mh-cover-empty">
        {Icon.book}
        <span>{book?.title || 'Китоб'}</span>
      </div>
    )}
    {isAudioBook(book) && <span className="mh-cover-badge" aria-label="Аудиокитоб">{Icon.headphones}</span>}
  </div>
)

const PriceTag = ({ price }) => {
  const value = Number(price)
  if (!price || Number.isNaN(value) || value <= 0) return <span className="mh-price mh-price-free">Ройгон</span>
  return <span className="mh-price">{value} смн</span>
}

const BookCard = ({ book }) => (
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

const Shelf = ({ title, subtitle, books, moreLink }) => (
  <section className="mh-section">
    <div className="mh-section-head">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {moreLink && (
        <Link to={moreLink} className="mh-more">Ҳама {Icon.chevron}</Link>
      )}
    </div>
    <div className="mh-shelf">
      {books.map((book) => <BookCard key={book.id} book={book} />)}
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
                <img className="mh-feature-bg" src={book.cover} alt="" aria-hidden="true" />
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
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [featured, setFeatured] = useState([])
  const [stories, setStories] = useState([])
  const [storyIndex, setStoryIndex] = useState(null)
  const [viewedStories, setViewedStories] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('khirad-viewed-stories') || '[]')) } catch { return new Set() }
  })
  const [activeCategory, setActiveCategory] = useState('all')
  const [userName, setUserName] = useState('')
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const [booksRes, catsRes, bannersRes, storiesRes] = await Promise.allSettled([
        getAllBooks(), getAllCategories(), getAllBanners(), getAllStories()
      ])
      if (cancelled) return
      const allBooks = booksRes.status === 'fulfilled' ? booksRes.value : []
      const cats = catsRes.status === 'fulfilled' ? catsRes.value : []
      const banners = bannersRes.status === 'fulfilled' ? bannersRes.value : []
      setBooks(allBooks)
      setCategories(cats)
      setStories(storiesRes.status === 'fulfilled' ? storiesRes.value : [])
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setIsLoggedIn(Boolean(currentUser))
      if (!currentUser) { setUserName(''); return }
      try {
        const data = await getUserById(currentUser.uid)
        const name = data?.nameUser || currentUser.displayName || ''
        setUserName(String(name).trim().split(/\s+/)[0] || '')
      } catch {
        setUserName(currentUser.displayName || '')
      }
    })
    return () => unsubscribe()
  }, [])

  // Китобҳо аз рӯи категория
  const shelves = useMemo(() => {
    return categories
      .map((cat) => {
        const name = String(cat.name || '').trim()
        const items = books.filter((b) => bookCategories(b).includes(name))
        return { id: cat.id, name, books: items }
      })
      .filter((s) => s.name && s.books.length > 0)
  }, [books, categories])

  const popular = useMemo(
    () => [...books]
      .sort((a, b) => ((Number(b.reads) || 0) - (Number(a.reads) || 0)) || ((Number(b.rating) || 0) - (Number(a.rating) || 0)))
      .slice(0, 12),
    [books]
  )

  const audioBooks = useMemo(() => books.filter(isAudioBook).slice(0, 12), [books])

  const markStoryViewed = (id) => {
    setViewedStories((prev) => {
      const next = new Set(prev)
      next.add(id)
      try { localStorage.setItem('khirad-viewed-stories', JSON.stringify([...next])) } catch { /* холӣ */ }
      return next
    })
  }

  const selectedShelf = shelves.find((s) => s.id === activeCategory)

  return (
    <div className="mobile-home">
      <header className="mh-appbar">
        <div className="mh-hello">
          <span>{greetingByTime()}{userName ? ',' : ''}</span>
          <strong>{userName || 'Маркази Хирад'}</strong>
        </div>
        <div className="mh-appbar-actions">
          <Link to="/notifications" className="mh-icon-btn" aria-label="Огоҳиҳо">{Icon.bell}</Link>
          <Link to={isLoggedIn ? '/profile' : '/login'} className="mh-icon-btn mh-avatar" aria-label="Профил">
            {userName ? userName.charAt(0).toUpperCase() : Icon.user}
          </Link>
        </div>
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

          {shelves.length > 0 && (
            <div className="mh-chips" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'all'}
                className={activeCategory === 'all' ? 'on' : ''}
                onClick={() => setActiveCategory('all')}
              >
                Ҳама
              </button>
              {shelves.map((s) => (
                <button
                  type="button"
                  role="tab"
                  key={s.id}
                  aria-selected={activeCategory === s.id}
                  className={activeCategory === s.id ? 'on' : ''}
                  onClick={() => setActiveCategory(s.id)}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {selectedShelf ? (
            <section className="mh-section">
              <div className="mh-section-head">
                <div>
                  <h2>{selectedShelf.name}</h2>
                  <p>{selectedShelf.books.length} китоб</p>
                </div>
              </div>
              <div className="mh-grid">
                {selectedShelf.books.map((book) => <BookCard key={book.id} book={book} />)}
              </div>
            </section>
          ) : (
            <>
              {popular.length > 0 && (
                <Shelf title="Маъмул" subtitle="Китобҳое, ки бештар мехонанд" books={popular} moreLink="/books" />
              )}
              {audioBooks.length > 0 && (
                <Shelf title="Аудиокитобҳо" subtitle="Гӯш кунед дар роҳ ва хона" books={audioBooks} />
              )}
              {shelves.map((s) => (
                <Shelf
                  key={s.id}
                  title={s.name}
                  books={s.books.slice(0, 15)}
                  moreLink={`/books?category=${encodeURIComponent(s.name)}`}
                />
              ))}
            </>
          )}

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
