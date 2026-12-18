import { useEffect, useMemo, useState } from 'react'
import { isFreeBook as isBookFree } from '../lib/pricing'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getAllBooks } from '../firebase/services/booksService'
import { getAuthorByName } from '../firebase/services/authorsService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { bookCategories, isAudioBook, BookCard } from './MobileHome'
import { hasPdf } from './MobileSearch'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileSearch.css'
import '../styles/MobileBooks.css'

// «Ҳамаи китобҳо» дар телефон: ҳамаи китобҳо, аудиокитобҳо, китобҳои як категория ё як муаллиф

const isFree = (book) => isBookFree(book)

const FILTERS = [
  { id: 'all', label: 'Ҳама' },
  { id: 'pdf', label: 'Китобҳо', test: (b) => hasPdf(b) || !isAudioBook(b) },
  { id: 'audio', label: 'Аудиокитобҳо', test: isAudioBook },
  { id: 'free', label: 'Ройгон', test: isFree },
  { id: 'paid', label: 'Пулакӣ', test: (b) => !isFree(b) }
]

const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true })
const SORTS = [
  { id: 'popular', label: 'Маъмул', fn: (a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0) },
  { id: 'rating', label: 'Рейтинг', fn: (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) },
  { id: 'title', label: 'Ном (А–Я)', fn: (a, b) => collator.compare(a.title || '', b.title || '') },
  { id: 'cheap', label: 'Арзонтар', fn: (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) }
]

const Icon = {
  back: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
  ),
  sort: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M6 12h12M10 18h4" /></svg>
  ),
  person: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
  ),
  empty: (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 48V14a4 4 0 0 1 4-4h22v38H14a4 4 0 0 0-4 4z" /><path d="M10 52a4 4 0 0 1 4-4h22" />
      <path d="M44 22v26M52 30v18" />
    </svg>
  )
}

const AuthorHero = ({ author, name, count }) => {
  const [open, setOpen] = useState(false)
  const [broken, setBroken] = useState(false)
  const info = String(author?.info || author?.bio || '').trim()
  const image = author?.image || author?.imageUrl
  return (
    <section className="mb-hero">
      <div className="mb-hero-top">
        <div className="mb-avatar">
          {image && !broken ? <img src={image} alt={name} onError={() => setBroken(true)} /> : Icon.person}
        </div>
        <div className="mb-hero-text">
          <span className="mb-kicker">Муаллиф</span>
          <h2>{name}</h2>
          <p>{count} китоб</p>
        </div>
      </div>
      {info && (
        <>
          <p className={`mb-bio ${open ? 'open' : ''}`}>{info}</p>
          {info.length > 220 && (
            <button type="button" className="mb-more" onClick={() => setOpen((v) => !v)}>
              {open ? 'Камтар' : 'Бештар'}
            </button>
          )}
        </>
      )}
    </section>
  )
}

const CategoryHero = ({ category, name, count }) => {
  const [open, setOpen] = useState(false)
  const info = String(category?.info || category?.description || '').trim()
  const image = category?.image || category?.imageUrl
  return (
    <section className="mb-hero mb-hero-cat">
      {image && <img className="mb-cat-img" src={image} alt="" />}
      <div className="mb-hero-text">
        <span className="mb-kicker">Категория</span>
        <h2>{name}</h2>
        <p>{count} китоб</p>
      </div>
      {info && (
        <>
          <p className={`mb-bio ${open ? 'open' : ''}`}>{info}</p>
          {info.length > 220 && (
            <button type="button" className="mb-more" onClick={() => setOpen((v) => !v)}>
              {open ? 'Камтар' : 'Бештар'}
            </button>
          )}
        </>
      )}
    </section>
  )
}

const MobileBooks = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const categoryParam = searchParams.get('category') || ''
  const authorParam = searchParams.get('author') || ''
  const audioOnly = searchParams.get('format') === 'audio'
  const freeOnly = searchParams.get('format') === 'free'

  const [books, setBooks] = useState([])
  const [author, setAuthor] = useState(null)
  const [category, setCategory] = useState(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('popular')
  const [sortOpen, setSortOpen] = useState(false)
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setFilter('all')
      const [booksRes, authorRes, catsRes] = await Promise.allSettled([
        getAllBooks(),
        authorParam ? getAuthorByName(authorParam) : Promise.resolve(null),
        categoryParam ? getAllCategories() : Promise.resolve([])
      ])
      if (cancelled) return
      if (booksRes.status === 'fulfilled') {
        setBooks(Array.isArray(booksRes.value) ? booksRes.value : [])
        setFailed(false)
      } else {
        setBooks([])
        setFailed(true)
      }
      setAuthor(authorRes.status === 'fulfilled' ? authorRes.value : null)
      const cats = catsRes.status === 'fulfilled' && Array.isArray(catsRes.value) ? catsRes.value : []
      setCategory(cats.find((c) => String(c.name || c.categoryName || '').trim() === categoryParam.trim()) || null)
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [authorParam, categoryParam])

  // Китобҳои ин саҳифа (пеш аз филтрҳои чипӣ)
  const scoped = useMemo(() => {
    let list = books
    if (categoryParam) list = list.filter((b) => bookCategories(b).includes(categoryParam) || b.categoryName === categoryParam)
    if (authorParam) list = list.filter((b) => String(b.author || '').trim() === authorParam.trim())
    if (audioOnly) list = list.filter(isAudioBook)
    if (freeOnly) list = list.filter(isFree)
    return list
  }, [books, categoryParam, authorParam, audioOnly, freeOnly])

  const filters = useMemo(
    () =>
      FILTERS.filter((f) => !(audioOnly && (f.id === 'audio' || f.id === 'pdf')) && !(freeOnly && f.id === 'free'))
        .map((f) => ({ ...f, count: f.test ? scoped.filter(f.test).length : scoped.length }))
        .filter((f) => f.id === 'all' || (f.count > 0 && f.count < scoped.length)),
    [scoped, audioOnly, freeOnly]
  )

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)
    const list = f?.test ? scoped.filter(f.test) : scoped
    const s = SORTS.find((x) => x.id === sort) || SORTS[0]
    return [...list].sort(s.fn)
  }, [scoped, filter, sort])

  // Сарлавҳа ҳангоми скролл паймон мешавад
  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const title = authorParam || categoryParam || (audioOnly ? 'Аудиокитобҳо' : freeOnly ? 'Китобҳои ройгон' : 'Ҳамаи китобҳо')
  const showHero = !loading && (authorParam || categoryParam)

  const goBack = () => {
    tapHaptic()
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }

  const currentSort = SORTS.find((s) => s.id === sort) || SORTS[0]

  return (
    <div className="mobile-home mobile-search mobile-books">
      <header className={`mb-bar ${compact ? 'compact' : ''}`}>
        <button type="button" className="mb-icon-btn" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <div className="mb-bar-title">
          <h1>{title}</h1>
          {!loading && <span>{scoped.length} китоб</span>}
        </div>
        <Link to="/search" className="mb-icon-btn" aria-label="Ҷустуҷӯ" onClick={() => tapHaptic()}>{Icon.search}</Link>
      </header>

      {showHero && authorParam && <AuthorHero author={author} name={authorParam} count={scoped.length} />}
      {showHero && categoryParam && !authorParam && (
        <CategoryHero category={category} name={categoryParam} count={scoped.length} />
      )}

      {!loading && scoped.length > 0 && (
        <div className={`mb-tools ${filters.length < 2 ? 'single' : ''}`}>
          {filters.length > 1 && <div className="ms-filters mb-filters" role="tablist">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`ms-filter ${filter === f.id ? 'active' : ''}`}
                onClick={() => { if (filter !== f.id) tapHaptic(); setFilter(f.id) }}
              >
                {f.label}
                {f.id !== 'all' && <span className="mb-count">{f.count}</span>}
              </button>
            ))}
          </div>}
          <div className="mb-sort">
            <button
              type="button"
              className={`mb-sort-btn ${sortOpen ? 'open' : ''}`}
              onClick={() => { tapHaptic(); setSortOpen((v) => !v) }}
              aria-haspopup="listbox"
              aria-expanded={sortOpen}
            >
              {Icon.sort}<span>{currentSort.label}</span>
            </button>
            {sortOpen && (
              <>
                <div className="mb-sort-backdrop" onClick={() => setSortOpen(false)} />
                <ul className="mb-sort-menu" role="listbox">
                  {SORTS.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={sort === s.id}
                        className={sort === s.id ? 'on' : ''}
                        onClick={() => { tapHaptic(); setSort(s.id); setSortOpen(false) }}
                      >
                        {s.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="mh-grid mb-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="mb-skel">
              <div className="mb-skel-cover" />
              <div className="mb-skel-line" />
              <div className="mb-skel-line short" />
            </div>
          ))}
        </div>
      ) : visible.length > 0 ? (
        <div className="mh-grid mb-grid">
          {visible.map((book) => <BookCard key={book.id} book={book} />)}
        </div>
      ) : (
        <div className="ms-empty mb-empty">
          <div className="ms-empty-art">{Icon.empty}</div>
          <h3>{failed ? 'Пайваст нашуд' : 'Китоб ёфт нашуд'}</h3>
          <p>
            {failed
              ? 'Интернетро санҷед ва аз нав кӯшиш кунед.'
              : 'Дар ин бахш ҳоло китоб нест. Ба зудӣ китобҳои нав илова мешаванд.'}
          </p>
          {failed ? (
            <button type="button" className="ms-empty-btn" onClick={() => window.location.reload()}>Аз нав кӯшиш</button>
          ) : (
            <Link to="/search" className="ms-empty-btn">Ба ҷустуҷӯ</Link>
          )}
        </div>
      )}
    </div>
  )
}

export default MobileBooks
