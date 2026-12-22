import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllAuthors } from '../firebase/services/authorsService'
import { getAllBooks } from '../firebase/services/booksService'
import { PageHead, Empty, Ico, Avatar, hueOf, hasCover } from '../components/desk/Desk'

// «Муаллифон» барои компютер: машҳуртаринҳо, ҷустуҷӯ ва алифбо
const collator = new Intl.Collator('ru', { sensitivity: 'base' })
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е')
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n).replace(/\s+\S*$/, '')}…` : t }

const DesktopAuthors = () => {
  const [authors, setAuthors] = useState([])
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [letter, setLetter] = useState('')

  useEffect(() => {
    Promise.all([getAllAuthors().catch(() => []), getAllBooks().catch(() => [])]).then(([a, b]) => {
      setAuthors(Array.isArray(a) ? a : []); setBooks(Array.isArray(b) ? b : []); setLoading(false)
    })
  }, [])

  const list = useMemo(() => {
    const byName = new Map()
    books.forEach((b) => {
      const n = String(b.author || '').trim(); if (!n) return
      const e = byName.get(n) || { books: [], reads: 0 }
      e.books.push(b); e.reads += Number(b.reads) || 0; byName.set(n, e)
    })
    return authors.filter((a) => a.name).map((a) => {
      const e = byName.get(String(a.name).trim()) || { books: [], reads: 0 }
      return { ...a, name: String(a.name).trim(), books: e.books, reads: e.reads }
    }).filter((a) => a.books.length > 0).sort((x, y) => collator.compare(x.name, y.name))
  }, [authors, books])

  const top = useMemo(() => [...list].sort((a, b) => b.reads - a.reads || b.books.length - a.books.length).slice(0, 4), [list])
  const letters = useMemo(() => [...new Set(list.map((a) => a.name[0].toUpperCase()))].sort(collator.compare), [list])
  const shown = useMemo(() => {
    const n = norm(q.trim())
    return list.filter((a) => (!letter || a.name[0].toUpperCase() === letter) && (!n || norm(a.name).includes(n)))
  }, [list, q, letter])

  return (
    <div className="kd">
      <PageHead eyebrow="Муаллифон" title="Онҳое, ки китоб навиштаанд" sub={loading ? ' ' : `${list.length} муаллиф · ${books.length} китоб`}>
        <label className="kd-find">
          <Ico n="search" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLetter('') }} placeholder="Номи муаллиф…" aria-label="Ҷустуҷӯи муаллиф" />
        </label>
      </PageHead>

      {loading ? (
        <div className="kda-top">{[0, 1, 2, 3].map((i) => <div key={i} className="kd-skel" style={{ height: 300, borderRadius: 24 }} />)}</div>
      ) : list.length === 0 ? (
        <Empty icon="user" title="Муаллиф ёфт нашуд" text="Рӯйхати муаллифон бор нашуд. Саҳифаро нав кунед." />
      ) : (
        <>
          {!q && !letter && (
            <section className="kda-top">
              {top.map((a) => (
                <Link key={a.id || a.name} to={`/books?author=${encodeURIComponent(a.name)}`} className="kda-feat">
                  <Avatar name={a.name} image={a.image || a.imageUrl} size={96} hue={hueOf(a.name)} />
                  <h3>{a.name}</h3>
                  <small>{a.books.length} китоб</small>
                  {(a.info || a.bio) && <p>{clip(a.info || a.bio, 110)}</p>}
                  <div className="kda-mini">
                    {a.books.filter(hasCover).slice(0, 3).map((b) => <img key={b.id} src={b.cover} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />)}
                  </div>
                </Link>
              ))}
            </section>
          )}

          <div className="kda-abc" role="toolbar" aria-label="Алифбо">
            <button type="button" className={!letter ? 'on' : ''} onClick={() => setLetter('')}>Ҳама</button>
            {letters.map((l) => <button key={l} type="button" className={letter === l ? 'on' : ''} onClick={() => { setLetter(l); setQ('') }}>{l}</button>)}
          </div>

          {shown.length === 0 ? (
            <Empty icon="search" title="Муаллиф ёфт нашуд" text={`Бо «${q}» муаллиф нест.`} />
          ) : (
            <div className="kda-grid">
              {shown.map((a) => (
                <Link key={a.id || a.name} to={`/books?author=${encodeURIComponent(a.name)}`} className="kda-row">
                  <Avatar name={a.name} image={a.image || a.imageUrl} size={56} hue={hueOf(a.name)} />
                  <div>
                    <h4>{a.name}</h4>
                    <small>{a.books.length} китоб{a.books.some((b) => b.narrator || b.audioTracks?.length) ? ' · аудио ҳаст' : ''}</small>
                  </div>
                  <Ico n="chev" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default DesktopAuthors
