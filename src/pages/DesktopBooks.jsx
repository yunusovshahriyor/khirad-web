import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAllBooks } from '../firebase/services/booksService'
import { getAuthorByName } from '../firebase/services/authorsService'
import { isFreeBook } from '../lib/pricing'
import { bookCategories } from './MobileHome'
import { BookCard, PageHead, Empty, GridSkeleton, Ico, Avatar, isAudio, coverFirst, hueOf } from '../components/desk/Desk'

// «Ҳамаи китобҳо» барои компютер: филтрҳо, тартиб, ҷустуҷӯ дар рӯйхат
const hasPdf = (b) => Boolean(b?.fullPdfUrl || b?.urlFile || b?.fullUrl || b?.demoUrl || b?.demoPdfUrl || b?.pdfUrl || b?.pdf)
const FILTERS = [
  { id: 'all', label: 'Ҳама' },
  { id: 'pdf', label: 'Китобҳо', test: (b) => hasPdf(b) || !isAudio(b) },
  { id: 'audio', label: 'Аудиокитобҳо', test: isAudio },
  { id: 'free', label: 'Ройгон', test: isFreeBook },
  { id: 'paid', label: 'Пулакӣ', test: (b) => !isFreeBook(b) }
]
const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true })
const reads = (b) => Number(b.reads) || 0
const SORTS = [
  { id: 'popular', label: 'Маъмул', fn: (a, b) => coverFirst(a, b) || reads(b) - reads(a) },
  { id: 'title', label: 'Аз рӯи ном (А–Я)', fn: (a, b) => collator.compare(a.title || '', b.title || '') },
  { id: 'cheap', label: 'Арзонтар', fn: (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) },
  { id: 'new', label: 'Навтарин', fn: (a, b) => (Number(b.createdAt?.seconds ?? Date.parse(b.createdAt) / 1000) || 0) - (Number(a.createdAt?.seconds ?? Date.parse(a.createdAt) / 1000) || 0) }
]
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е')
const PAGE = 48

const AuthorHero = ({ author, name, count }) => {
  const [open, setOpen] = useState(false)
  const info = String(author?.info || author?.bio || '').trim()
  return (
    <section className="kdb-author">
      <Avatar name={name} image={author?.image || author?.imageUrl} size={120} hue={hueOf(name)} />
      <div>
        <span className="kd-eyebrow">Муаллиф</span>
        <h1>{name}</h1>
        <small>{count} китоб дар Хирад</small>
        {info && (
          <>
            <p className={open ? 'open' : ''}>{info}</p>
            {info.length > 300 && <button type="button" onClick={() => setOpen(!open)}>{open ? 'Камтар' : 'Бештар хондан'}</button>}
          </>
        )}
      </div>
    </section>
  )
}

const DesktopBooks = ({ searchMode = false }) => {
  const [searchParams] = useSearchParams()
  const categoryParam = searchParams.get('category') || ''
  const authorParam = searchParams.get('author') || ''
  const format = searchParams.get('format') || ''
  const [books, setBooks] = useState([])
  const [author, setAuthor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('popular')
  const [q, setQ] = useState(() => searchParams.get('q') || '')
  const [limit, setLimit] = useState(PAGE)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.allSettled([getAllBooks(), authorParam ? getAuthorByName(authorParam) : Promise.resolve(null)]).then(([b, a]) => {
      if (cancelled) return
      setBooks(b.status === 'fulfilled' && Array.isArray(b.value) ? b.value : [])
      setFailed(b.status === 'rejected')
      setAuthor(a.status === 'fulfilled' ? a.value : null)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [authorParam])

  useEffect(() => { setFilter('all'); if (!searchMode) setQ(''); setLimit(PAGE) }, [categoryParam, authorParam, format, searchMode])

  const scoped = useMemo(() => {
    let list = books
    if (categoryParam) list = list.filter((b) => bookCategories(b).includes(categoryParam) || b.categoryName === categoryParam)
    if (authorParam) list = list.filter((b) => String(b.author || '').trim() === authorParam.trim())
    if (format === 'audio') list = list.filter(isAudio)
    if (format === 'free') list = list.filter(isFreeBook)
    return list
  }, [books, categoryParam, authorParam, format])

  const filters = useMemo(() => FILTERS
    .filter((f) => !(format === 'audio' && (f.id === 'audio' || f.id === 'pdf')) && !(format === 'free' && (f.id === 'free' || f.id === 'paid')))
    .map((f) => ({ ...f, count: f.test ? scoped.filter(f.test).length : scoped.length }))
    .filter((f) => f.id === 'all' || (f.count > 0 && f.count < scoped.length)), [scoped, format])

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)
    let list = f?.test ? scoped.filter(f.test) : scoped
    const n = norm(q.trim())
    if (n) list = list.filter((b) => norm(b.title).includes(n) || norm(b.author).includes(n))
    return [...list].sort((SORTS.find((s) => s.id === sort) || SORTS[0]).fn)
  }, [scoped, filter, sort, q])

  // Дастаҳо барои гузариш (танҳо дар саҳифаи умумӣ)
  const cats = useMemo(() => {
    if (categoryParam || authorParam) return []
    const counts = new Map()
    scoped.forEach((b) => bookCategories(b).forEach((c) => counts.set(c, (counts.get(c) || 0) + 1)))
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
  }, [scoped, categoryParam, authorParam])

  const title = searchMode ? 'Ҷустуҷӯ' : authorParam || categoryParam || (format === 'audio' ? 'Аудиокитобҳо' : format === 'free' ? 'Китобҳои ройгон' : 'Ҳамаи китобҳо')
  const eyebrow = searchMode ? 'Китоб ё муаллифро ёбед' : categoryParam ? 'Даста' : format === 'audio' ? 'Барои гӯш кардан' : format === 'free' ? 'Барои ҳама дастрас' : 'Китобхона'
  return (
    <div className="kd kdb">
      {authorParam
        ? (!loading && <AuthorHero author={author} name={authorParam} count={scoped.length} />)
        : (
          <PageHead eyebrow={eyebrow} title={title} sub={loading ? ' ' : q.trim() ? `${visible.length} натиҷа аз ${scoped.length} китоб` : `${scoped.length} китоб`} />
        )}

      {categoryParam && (
        <nav className="kdb-crumbs"><Link to="/categories">Ҳамаи дастаҳо</Link><span>›</span><b>{categoryParam}</b></nav>
      )}

      {cats.length > 1 && (
        <div className="kdb-cats">
          {cats.map(([c, n]) => <Link key={c} to={`/books?category=${encodeURIComponent(c)}`}>{c}<small>{n}</small></Link>)}
          <Link to="/categories" className="all">Ҳамаи дастаҳо →</Link>
        </div>
      )}

      <div className="kd-tools">
        {filters.length > 1 && (
          <div className="kd-chips">
            {filters.map((f) => (
              <button key={f.id} type="button" className={`kd-chip ${filter === f.id ? 'on' : ''}`} onClick={() => { setFilter(f.id); setLimit(PAGE) }}>
                {f.label}<small>{f.count}</small>
              </button>
            ))}
          </div>
        )}
        <label className="kd-find">
          <Ico n="search" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} placeholder={`Ҷустуҷӯ дар ${scoped.length} китоб`} aria-label="Ҷустуҷӯ дар рӯйхат" autoFocus={searchMode} />
          {q && <button type="button" className="kdb-clear" onClick={() => setQ('')} aria-label="Тоза кардан"><Ico n="x" /></button>}
        </label>
        <select className="kd-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Тартиб">
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {loading ? <GridSkeleton /> : visible.length === 0 ? (
        <Empty
          icon={failed ? 'x' : 'search'}
          title={failed ? 'Китобҳо бор нашуданд' : 'Китоб ёфт нашуд'}
          text={failed ? 'Пайвасти интернетро санҷед ва саҳифаро нав кунед.' : q ? `Бо «${q}» ҳеҷ китоб ёфт нашуд. Калимаи дигарро санҷед.` : 'Дар ин бахш ҳоло китоб нест.'}
          action={q ? <button type="button" className="kd-btn ghost" onClick={() => setQ('')}>Тоза кардани ҷустуҷӯ</button> : <Link to="/books" className="kd-btn">Ҳамаи китобҳо</Link>}
        />
      ) : (
        <>
          <div className="kd-grid">{visible.slice(0, limit).map((b) => <BookCard key={b.id} book={b} />)}</div>
          {visible.length > limit && (
            <div className="kd-more-wrap">
              <button type="button" className="kd-btn ghost" onClick={() => setLimit((l) => l + PAGE)}>Боз нишон додан · {visible.length - limit}</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default DesktopBooks
