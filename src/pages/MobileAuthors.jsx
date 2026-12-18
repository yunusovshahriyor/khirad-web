import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getAllAuthors } from '../firebase/services/authorsService'
import { getAllBooks } from '../firebase/services/booksService'
import { isAudioBook } from './MobileHome'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileSearch.css'
import '../styles/MobileBooks.css'
import '../styles/MobileAuthors.css'

// «Муаллифон» дар телефон: муаллифони маъмул ва рӯйхати алифбоӣ бо ҷустуҷӯ

const FOLD = { ӣ: 'и', ӯ: 'у', ҳ: 'х', ҷ: 'ч', қ: 'к', ғ: 'г', ё: 'е', й: 'и' }
const normalize = (v) =>
  String(v || '').toLowerCase().replace(/[ӣӯҳҷқғёй]/g, (ch) => FOLD[ch]).replace(/\s+/g, ' ').trim()
const collator = new Intl.Collator('ru', { sensitivity: 'base' })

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
  chevron: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
  ),
  headphones: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" /></svg>
  ),
  empty: (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="32" cy="22" r="10" /><path d="M14 54a18 18 0 0 1 36 0" /></svg>
  )
}

const initials = (name) =>
  String(name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

const Avatar = ({ author, size }) => {
  const [broken, setBroken] = useState(false)
  const [loaded, setLoaded] = useState(false)
  return (
    <span className={`mau-avatar ${size || ''}`}>
      {!loaded && <span className="mau-initials">{initials(author.name)}</span>}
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

const authorLink = (name) => `/books?author=${encodeURIComponent(name)}`

const MobileAuthors = () => {
  const navigate = useNavigate()
  const [authors, setAuthors] = useState([])
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      const [aRes, bRes] = await Promise.allSettled([getAllAuthors(), getAllBooks()])
      if (cancelled) return
      setFailed(aRes.status !== 'fulfilled' && bRes.status !== 'fulfilled')
      setAuthors(aRes.status === 'fulfilled' && Array.isArray(aRes.value) ? aRes.value : [])
      setBooks(bRes.status === 'fulfilled' && Array.isArray(bRes.value) ? bRes.value : [])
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

  // Муаллифон + шумора, аудио ва хонишҳои китобҳояшон (танҳо онҳое, ки китоб доранд)
  const list = useMemo(() => {
    const map = new Map()
    authors.forEach((a) => {
      const key = a.name.trim()
      if (key && !map.has(key)) map.set(key, { ...a, name: key, count: 0, audio: 0, reads: 0 })
    })
    books.forEach((b) => {
      const key = String(b.author || '').trim()
      if (!key) return
      if (!map.has(key)) map.set(key, { id: key, name: key, image: '', info: '', count: 0, audio: 0, reads: 0 })
      const a = map.get(key)
      a.count += 1
      a.reads += Number(b.reads) || 0
      if (isAudioBook(b)) a.audio += 1
    })
    return [...map.values()].filter((a) => a.count > 0).sort((a, b) => collator.compare(a.name, b.name))
  }, [authors, books])

  const popular = useMemo(
    () => [...list].filter((a) => a.image).sort((a, b) => b.reads - a.reads || b.count - a.count).slice(0, 10),
    [list]
  )

  const q = normalize(query)
  const visible = q ? list.filter((a) => normalize(a.name).includes(q)) : list

  // Гурӯҳбандӣ аз рӯи ҳарфи аввал
  const groups = useMemo(() => {
    const out = []
    visible.forEach((a) => {
      const letter = (a.name[0] || '#').toUpperCase()
      const last = out[out.length - 1]
      if (last && last.letter === letter) last.items.push(a)
      else out.push({ letter, items: [a] })
    })
    return out
  }, [visible])

  const jump = (letter) => {
    tapHaptic()
    const el = document.getElementById(`mau-letter-${letter}`)
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - 118
    window.scrollTo({ top, behavior: 'smooth' })
  }

  const goBack = () => {
    tapHaptic()
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <div className="mobile-home mobile-search mobile-books mobile-authors">
      <header className={`mb-bar ${compact ? 'compact' : ''}`}>
        <button type="button" className="mb-icon-btn" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <div className="mb-bar-title">
          <h1>Муаллифон</h1>
          {!loading && <span>{list.length} муаллиф</span>}
        </div>
        {/* Ҷои холӣ, то сарлавҳа дар марказ монад (ҷустуҷӯ дар худи саҳифа ҳаст) */}
        <span className="mb-icon-btn mau-bar-spacer" aria-hidden="true" />
      </header>

      {!loading && list.length > 6 && (
        <div className="mau-search-wrap">
          <div className="ms-field mau-field">
            <span className="ms-field-icon">{Icon.search}</span>
            <input
              type="search"
              placeholder="Ҷустуҷӯи муаллиф"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Ҷустуҷӯи муаллиф"
            />
            {query && (
              <button type="button" className="mau-clear" onClick={() => setQuery('')} aria-label="Тоза кардан">{Icon.close}</button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="mau-body">
          <div className="mau-popular">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="mau-pop"><span className="mau-skel mau-skel-avatar" /><span className="mau-skel mau-skel-line" /></div>
            ))}
          </div>
          <div className="mau-list">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="mau-row"><span className="mau-skel mau-skel-row-avatar" /><span className="mau-row-body"><span className="mau-skel mau-skel-line" /><span className="mau-skel mau-skel-line short" /></span></div>
            ))}
          </div>
        </div>
      ) : visible.length > 0 ? (
        <div className="mau-body">
          {!q && popular.length > 2 && (
            <section className="mau-section">
              <h2 className="mau-heading">Маъмул</h2>
              <div className="mau-popular">
                {popular.map((a) => (
                  <Link key={a.name} to={authorLink(a.name)} className="mau-pop" onClick={() => tapHaptic()}>
                    <Avatar author={a} size="lg" />
                    <span className="mau-pop-name">{a.name}</span>
                    <span className="mau-pop-count">{a.count} китоб</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {!q && groups.length > 4 && (
            <div className="mau-letters" role="navigation" aria-label="Ҳарфҳо">
              {groups.map((g) => (
                <button key={g.letter} type="button" onClick={() => jump(g.letter)}>{g.letter}</button>
              ))}
            </div>
          )}

          {q && <p className="ms-count">{visible.length} муаллиф ёфт шуд</p>}

          {groups.map((g) => (
            <section key={g.letter} className="mau-group">
              <h3 id={`mau-letter-${g.letter}`} className="mau-letter">{g.letter}</h3>
              <div className="mau-list">
                {g.items.map((a) => (
                  <Link key={a.name} to={authorLink(a.name)} className="mau-row" onClick={() => tapHaptic()}>
                    <Avatar author={a} />
                    <span className="mau-row-body">
                      <span className="mau-row-name">{a.name}</span>
                      <span className="mau-row-meta">
                        {a.count} китоб
                        {a.audio > 0 && <span className="mau-audio">{Icon.headphones}{a.audio}</span>}
                      </span>
                      {a.info && <span className="mau-row-bio">{String(a.info).replace(/\s+/g, ' ').trim()}</span>}
                    </span>
                    <span className="mau-go">{Icon.chevron}</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="ms-empty mb-empty">
          <div className="ms-empty-art">{Icon.empty}</div>
          <h3>{failed ? 'Пайваст нашуд' : q ? 'Муаллиф ёфт нашуд' : 'Ҳоло муаллиф нест'}</h3>
          <p>{failed ? 'Интернетро санҷед ва аз нав кӯшиш кунед.' : q ? 'Номи дигарро санҷед.' : 'Ба зудӣ муаллифони нав илова мешаванд.'}</p>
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

export default MobileAuthors
