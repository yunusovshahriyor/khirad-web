import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getAllBooks } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { bookCategories, isAudioBook } from './MobileHome'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileSearch.css'
import '../styles/MobileBooks.css'
import '../styles/MobileCategories.css'

// «Дастабандӣ» дар телефон: кортҳои рангини категорияҳо бо обложкаҳои китобҳояшон

const TONES = [
  ['#48877a', '#1e4a40'],
  ['#c98a2e', '#8a5a14'],
  ['#5b6fa8', '#2f3f70'],
  ['#a0565f', '#6a2e36'],
  ['#4f8a9e', '#24566a'],
  ['#7a6aa6', '#4a3b75'],
  ['#6f8a3e', '#3e5520'],
  ['#b0674a', '#743a23']
]

const FOLD = { ӣ: 'и', ӯ: 'у', ҳ: 'х', ҷ: 'ч', қ: 'к', ғ: 'г', ё: 'е', й: 'и' }
const normalize = (v) =>
  String(v || '').toLowerCase().replace(/[ӣӯҳҷқғёй]/g, (ch) => FOLD[ch]).replace(/\s+/g, ' ').trim()

const hasCover = (b) => b?.cover && b.cover !== '/api/placeholder/120/180'

const Icon = {
  back: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
  ),
  headphones: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" /></svg>
  ),
  books: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
  ),
  empty: (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 18a4 4 0 0 1 4-4h12l5 6h23a4 4 0 0 1 4 4v22a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" />
    </svg>
  )
}

/** Корти категория; бо onPick ҳамчун тугма (масалан дар Ҷустуҷӯ), вагарна пайванд ба /books */
export const CategoryTile = ({ cat, index, big, onPick }) => {
  const [from, to] = TONES[index % TONES.length]
  const body = (
    <>
      <div className="mcat-tile-text">
        <span className="mcat-tile-name">{cat.name}</span>
        <span className="mcat-tile-count">
          {cat.count} китоб
          {cat.audio > 0 && <span className="mcat-tile-audio">{Icon.headphones}{cat.audio}</span>}
        </span>
      </div>
      {cat.covers.length > 0 && (
        <div className="mcat-stack" aria-hidden="true">
          {cat.covers.map((src, i) => (
            <img key={src} src={src} alt="" loading="lazy" decoding="async" style={{ '--i': i }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          ))}
        </div>
      )}
    </>
  )
  const className = `mcat-tile ${big ? 'mcat-tile-big' : ''}`
  const style = { '--from': from, '--to': to }
  if (onPick) {
    return (
      <button type="button" className={className} style={style} onClick={() => onPick(cat.name)}>
        {body}
      </button>
    )
  }
  return (
    <Link to={`/books?category=${encodeURIComponent(cat.name)}`} className={className} style={style} onClick={() => tapHaptic()}>
      {body}
    </Link>
  )
}

/** Категорияҳо бо шумораи китобҳо ва то 3 обложкаи маъмултарин */
export const buildCategoryTiles = (books, categories) => {
  const map = new Map()
  const ensure = (name) => {
    if (!map.has(name)) map.set(name, { name, count: 0, audio: 0, books: [] })
    return map.get(name)
  }
  categories.forEach((c) => {
    const name = String(c.name || c.categoryName || '').trim()
    if (name) ensure(name)
  })
  books.forEach((b) =>
    bookCategories(b).forEach((name) => {
      const t = ensure(name)
      t.count += 1
      if (isAudioBook(b)) t.audio += 1
      t.books.push(b)
    })
  )
  return [...map.values()]
    .filter((t) => t.count > 0)
    .map((t) => ({
      ...t,
      covers: [...t.books]
        .filter(hasCover)
        .sort((a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0))
        .slice(0, 3)
        .map((b) => b.cover)
    }))
    .sort((a, b) => b.count - a.count)
}

const MobileCategories = () => {
  const navigate = useNavigate()
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const [booksRes, catsRes] = await Promise.allSettled([getAllBooks(), getAllCategories()])
      if (cancelled) return
      setFailed(booksRes.status !== 'fulfilled')
      setBooks(booksRes.status === 'fulfilled' && Array.isArray(booksRes.value) ? booksRes.value : [])
      setCategories(catsRes.status === 'fulfilled' && Array.isArray(catsRes.value) ? catsRes.value : [])
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const tiles = useMemo(() => buildCategoryTiles(books, categories), [books, categories])

  const q = normalize(query)
  const visible = q ? tiles.filter((t) => normalize(t.name).includes(q)) : tiles
  const audioCount = useMemo(() => books.filter(isAudioBook).length, [books])

  const goBack = () => {
    tapHaptic()
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <div className="mobile-home mobile-search mobile-books mobile-categories">
      <header className={`mb-bar ${compact ? 'compact' : ''}`}>
        <button type="button" className="mb-icon-btn" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <div className="mb-bar-title">
          <h1>Дастабандӣ</h1>
          {!loading && <span>{tiles.length} категория</span>}
        </div>
        <Link to="/search" className="mb-icon-btn" aria-label="Ҷустуҷӯ" onClick={() => tapHaptic()}>{Icon.search}</Link>
      </header>

      {!loading && tiles.length > 5 && (
        <div className="mcat-search-wrap">
          <label className="ms-field mcat-field">
            <span className="ms-field-icon">{Icon.search}</span>
            <input
              type="search"
              placeholder="Ҷустуҷӯи категория"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Ҷустуҷӯи категория"
            />
            {query && (
              <button type="button" className="mcat-clear" onClick={() => setQuery('')} aria-label="Тоза кардан">{Icon.close}</button>
            )}
          </label>
        </div>
      )}

      {loading ? (
        <div className="mcat-body">
          <div className="mcat-quick">
            <div className="mcat-skel mcat-skel-quick" />
            <div className="mcat-skel mcat-skel-quick" />
          </div>
          <div className="mcat-grid">
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="mcat-skel mcat-skel-tile" />)}
          </div>
        </div>
      ) : visible.length > 0 ? (
        <div className="mcat-body">
          {!q && (
            <div className="mcat-quick">
              <Link to="/books" className="mcat-quick-card" onClick={() => tapHaptic()}>
                <span className="mcat-quick-icon">{Icon.books}</span>
                <span className="mcat-quick-text"><b>Ҳамаи китобҳо</b><small>{books.length} китоб</small></span>
              </Link>
              {audioCount > 0 && (
                <Link to="/books?format=audio" className="mcat-quick-card" onClick={() => tapHaptic()}>
                  <span className="mcat-quick-icon mcat-quick-audio">{Icon.headphones}</span>
                  <span className="mcat-quick-text"><b>Аудиокитобҳо</b><small>{audioCount} китоб</small></span>
                </Link>
              )}
            </div>
          )}
          <div className="mcat-grid">
            {visible.map((cat, i) => (
              <CategoryTile key={cat.name} cat={cat} index={tiles.indexOf(cat)} big={!q && i === 0} />
            ))}
          </div>
        </div>
      ) : (
        <div className="ms-empty mb-empty">
          <div className="ms-empty-art">{Icon.empty}</div>
          <h3>{failed ? 'Пайваст нашуд' : q ? 'Категория ёфт нашуд' : 'Ҳоло категория нест'}</h3>
          <p>{failed ? 'Интернетро санҷед ва аз нав кӯшиш кунед.' : q ? 'Номи дигарро санҷед.' : 'Ба зудӣ китобҳо илова мешаванд.'}</p>
          {failed ? (
            <button type="button" className="ms-empty-btn" onClick={() => window.location.reload()}>Аз нав кӯшиш</button>
          ) : q ? (
            <button type="button" className="ms-empty-btn" onClick={() => setQuery('')}>Тоза кардан</button>
          ) : null}
        </div>
      )}
    </div>
  )
}

export default MobileCategories
