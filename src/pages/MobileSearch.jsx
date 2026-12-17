import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAllBooks } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { bookCategories, isAudioBook, Cover, PriceTag } from './MobileHome'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileSearch.css'

// Экрани ҷустуҷӯи мобилӣ: ҷустуҷӯ дар браузер, бе фарқи ҳарфҳои калону хурд ва ҳарфҳои тоҷикӣ/русӣ

const RECENT_KEY = 'khirad-recent-searches'
const RECENT_MAX = 8

const FOLD = { ӣ: 'и', ӯ: 'у', ҳ: 'х', ҷ: 'ч', қ: 'к', ғ: 'г', ё: 'е', й: 'и' }
const normalize = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[ӣӯҳҷқғёй]/g, (ch) => FOLD[ch])
    .replace(/\s+/g, ' ')
    .trim()

export const hasPdf = (book) =>
  Boolean(book?.fullPdfUrl || book?.urlFile || book?.fullUrl || book?.pdfUrl || book?.pdf || book?.demoUrl || book?.demoPdfUrl)

const isFree = (book) => !(Number(book?.price) > 0)

const FILTERS = [
  { id: 'all', label: 'Ҳама' },
  { id: 'pdf', label: 'Китобҳо', test: (b) => hasPdf(b) || !isAudioBook(b) },
  { id: 'audio', label: 'Аудиокитобҳо', test: isAudioBook },
  { id: 'free', label: 'Ройгон', test: isFree }
]

const TILE_TONES = [
  ['#48877a', '#1e4a40'],
  ['#c98a2e', '#8a5a14'],
  ['#5b6fa8', '#2f3f70'],
  ['#a0565f', '#6a2e36'],
  ['#4f8a9e', '#24566a'],
  ['#7a6aa6', '#4a3b75']
]

const loadRecent = () => {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string') : []
  } catch {
    return []
  }
}

const Icon = {
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
  ),
  chevron: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
  ),
  back: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
  ),
  empty: (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 48V14a4 4 0 0 1 4-4h22v38H14a4 4 0 0 0-4 4z" />
      <path d="M10 52a4 4 0 0 1 4-4h22" />
      <circle cx="44" cy="38" r="9" /><path d="m51 45 7 7" />
    </svg>
  )
}

// Қисми ёфтшударо дар матн ғафс нишон медиҳад
const Highlight = ({ text, query }) => {
  const source = String(text || '')
  const q = normalize(query)
  if (!q) return source
  const base = source.replace(/\s+/g, ' ').trim()
  const folded = normalize(base)
  // Ивазкунии ҳарфҳо як ба як аст, бинобар ин индексҳо мувофиқ мемонанд
  if (folded.length !== base.length) return base
  const at = folded.indexOf(q)
  if (at < 0) return base
  return (
    <>
      {base.slice(0, at)}
      <mark>{base.slice(at, at + q.length)}</mark>
      {base.slice(at + q.length)}
    </>
  )
}

const ResultRow = ({ book, query, onOpen }) => {
  const audio = isAudioBook(book)
  const pdf = hasPdf(book)
  return (
    <Link to={`/book/${book.id}`} className="ms-row" onClick={onOpen}>
      <Cover book={book} className="ms-row-cover" />
      <div className="ms-row-body">
        <div className="ms-row-title"><Highlight text={book.title || 'Бе ном'} query={query} /></div>
        <div className="ms-row-author"><Highlight text={book.author || 'Муаллиф номаълум'} query={query} /></div>
        <div className="ms-row-meta">
          {(pdf || !audio) && <span className="ms-chip">PDF</span>}
          {audio && <span className="ms-chip ms-chip-audio">Аудио</span>}
          {Number(book.rating) > 0 && (
            <span className="ms-rating">{Icon.star}{Number(book.rating).toFixed(1)}</span>
          )}
          <span className="ms-row-price"><PriceTag price={book.price} /></span>
        </div>
      </div>
      <span className="ms-row-go">{Icon.chevron}</span>
    </Link>
  )
}

const MobileSearch = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [debounced, setDebounced] = useState(query)
  const [filter, setFilter] = useState('all')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [recent, setRecent] = useState(loadRecent)
  const [focused, setFocused] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const [booksRes, catsRes] = await Promise.allSettled([getAllBooks(), getAllCategories()])
      if (cancelled) return
      if (booksRes.status === 'fulfilled') {
        setBooks(Array.isArray(booksRes.value) ? booksRes.value : [])
        setError(false)
      } else {
        setError(true)
      }
      if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) setCategories(catsRes.value)
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 200)
    return () => clearTimeout(t)
  }, [query])

  // Ҳолатро дар URL нигоҳ медорем, то тугмаи "бозгашт" натиҷаҳоро барқарор кунад
  useEffect(() => {
    const next = {}
    if (debounced.trim()) next.q = debounced.trim()
    if (category) next.category = category
    setSearchParams(next, { replace: true })
  }, [debounced, category, setSearchParams])

  const index = useMemo(
    () =>
      books.map((book) => ({
        book,
        title: normalize(book.title),
        author: normalize(book.author),
        rest: normalize([book.narrator, book.publisher, ...bookCategories(book)].filter(Boolean).join(' '))
      })),
    [books]
  )

  const categoryTiles = useMemo(() => {
    const counts = new Map()
    books.forEach((b) => bookCategories(b).forEach((c) => counts.set(c, (counts.get(c) || 0) + 1)))
    const order = categories.map((c) => String(c.name || '').trim()).filter(Boolean)
    const names = [...new Set([...order, ...counts.keys()])]
    return names.filter((n) => counts.get(n) > 0).map((name) => ({ name, count: counts.get(name) }))
  }, [books, categories])

  const trending = useMemo(
    () =>
      [...books]
        .sort((a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0))
        .slice(0, 5),
    [books]
  )

  const q = normalize(debounced)
  const isSearching = Boolean(q || category)

  const results = useMemo(() => {
    if (!isSearching) return []
    const words = q ? q.split(' ') : []
    const test = FILTERS.find((f) => f.id === filter)?.test
    return index
      .filter(({ book }) => !category || bookCategories(book).includes(category))
      .filter(({ book }) => !test || test(book))
      .map((entry) => {
        if (!words.length) return { entry, score: 1 }
        const hay = `${entry.title} ${entry.author} ${entry.rest}`
        if (!words.every((w) => hay.includes(w))) return null
        let score = 1
        if (entry.title.startsWith(q)) score += 6
        else if (entry.title.includes(q)) score += 4
        if (entry.author.includes(q)) score += 3
        return { entry, score }
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || (Number(b.entry.book.reads) || 0) - (Number(a.entry.book.reads) || 0))
      .map(({ entry }) => entry.book)
  }, [index, q, category, filter, isSearching])

  const saveRecent = (term) => {
    const value = String(term || '').trim()
    if (!value) return
    setRecent((prev) => {
      const next = [value, ...prev.filter((s) => s.toLowerCase() !== value.toLowerCase())].slice(0, RECENT_MAX)
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const removeRecent = (term) => {
    setRecent((prev) => {
      const next = prev.filter((s) => s !== term)
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  const clearRecent = () => {
    setRecent([])
    try { localStorage.removeItem(RECENT_KEY) } catch { /* ignore */ }
  }

  const applyTerm = (term) => {
    setQuery(term)
    setDebounced(term)
    saveRecent(term)
  }

  const clearQuery = () => {
    setQuery('')
    setDebounced('')
    inputRef.current?.focus()
  }

  const pickCategory = (name) => {
    tapHaptic()
    setCategory(name)
    setFilter('all')
    window.scrollTo({ top: 0 })
  }

  const exitSearch = () => {
    setQuery('')
    setDebounced('')
    setCategory('')
    setFilter('all')
    inputRef.current?.blur()
  }

  const onSubmit = (e) => {
    e.preventDefault()
    saveRecent(query)
    inputRef.current?.blur()
  }

  const showCancel = focused || isSearching

  return (
    <div className="mobile-home mobile-search">
      <header className="ms-bar">
        <h1 className="ms-heading">Ҷустуҷӯ</h1>
        <div className="ms-field-row">
          <form className={`ms-field ${focused ? 'focused' : ''}`} role="search" onSubmit={onSubmit}>
            <span className="ms-field-icon">{Icon.search}</span>
            <input
              ref={inputRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck="false"
              placeholder="Китоб, муаллиф ё хонанда"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 120)}
              aria-label="Ҷустуҷӯи китобҳо"
            />
            {query && (
              <button type="button" className="ms-clear" onClick={clearQuery} aria-label="Тоза кардан">
                {Icon.close}
              </button>
            )}
          </form>
          {showCancel && (
            <button type="button" className="ms-cancel" onClick={exitSearch}>Бекор</button>
          )}
        </div>

        {isSearching && (
          <div className="ms-filters" role="tablist">
            {category && (
              <button type="button" className="ms-filter ms-filter-cat" onClick={() => setCategory('')}>
                {category}<span aria-hidden="true">{Icon.close}</span>
              </button>
            )}
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`ms-filter ${filter === f.id ? 'active' : ''}`}
                onClick={() => { if (filter !== f.id) tapHaptic(); setFilter(f.id) }}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {loading ? (
        <div className="ms-body">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="ms-row ms-skel">
              <div className="ms-skel-cover" />
              <div className="ms-row-body">
                <div className="ms-skel-line" style={{ width: '70%' }} />
                <div className="ms-skel-line" style={{ width: '45%' }} />
                <div className="ms-skel-line" style={{ width: '30%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="ms-empty">
          <div className="ms-empty-art">{Icon.empty}</div>
          <h3>Китобҳо бор нашуданд</h3>
          <p>Пайвастшавиро тафтиш кунед ва саҳифаро аз боло ба поён кашед.</p>
        </div>
      ) : isSearching ? (
        <div className="ms-body">
          {results.length > 0 ? (
            <>
              <div className="ms-count">
                {results.length} натиҷа{category && !q ? ` дар «${category}»` : ''}
              </div>
              <div className="ms-list">
                {results.map((book) => (
                  <ResultRow key={book.id} book={book} query={q ? debounced : ''} onOpen={() => saveRecent(query)} />
                ))}
              </div>
            </>
          ) : (
            <div className="ms-empty">
              <div className="ms-empty-art">{Icon.empty}</div>
              <h3>Китоб ёфт нашуд</h3>
              <p>
                {q ? <>Барои «{debounced.trim()}» натиҷа нест. </> : null}
                Калимаи дигар ё филтри дигарро санҷед.
              </p>
              {filter !== 'all' && (
                <button type="button" className="ms-empty-btn" onClick={() => setFilter('all')}>Ҳамаи форматҳо</button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="ms-body">
          {recent.length > 0 && (
            <section className="ms-section">
              <div className="ms-section-head">
                <h2>Ҷустуҷӯҳои охирин</h2>
                <button type="button" className="ms-link" onClick={clearRecent}>Тоза кардан</button>
              </div>
              <div className="ms-recent">
                {recent.map((term) => (
                  <div key={term} className="ms-recent-item">
                    <button type="button" className="ms-recent-term" onClick={() => applyTerm(term)}>
                      <span className="ms-recent-icon">{Icon.clock}</span>
                      <span>{term}</span>
                    </button>
                    <button type="button" className="ms-recent-x" onClick={() => removeRecent(term)} aria-label={`Нест кардани «${term}»`}>
                      {Icon.close}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {categoryTiles.length > 0 && (
            <section className="ms-section">
              <div className="ms-section-head"><h2>Категорияҳо</h2><Link to="/categories" className="ms-link" onClick={() => tapHaptic()}>Ҳама</Link></div>
              <div className="ms-tiles">
                {categoryTiles.map((cat, i) => {
                  const [from, to] = TILE_TONES[i % TILE_TONES.length]
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      className="ms-tile"
                      style={{ '--from': from, '--to': to }}
                      onClick={() => pickCategory(cat.name)}
                    >
                      <span className="ms-tile-name">{cat.name}</span>
                      <span className="ms-tile-count">{cat.count} китоб</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {trending.length > 0 && (
            <section className="ms-section">
              <div className="ms-section-head"><h2>Бештар мехонанд</h2></div>
              <ol className="ms-top">
                {trending.map((book, i) => (
                  <li key={book.id}>
                    <Link to={`/book/${book.id}`} className="ms-top-item">
                      <span className="ms-top-rank">{i + 1}</span>
                      <Cover book={book} className="ms-top-cover" />
                      <span className="ms-top-text">
                        <span className="ms-top-title">{book.title || 'Бе ном'}</span>
                        <span className="ms-top-author">{book.author || 'Муаллиф номаълум'}</span>
                      </span>
                      <span className="ms-row-go">{Icon.chevron}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default MobileSearch
