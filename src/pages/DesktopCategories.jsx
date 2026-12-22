import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBooks } from '../firebase/services/booksService'
import { bookCategories } from './MobileHome'
import { PageHead, Empty, hasCover, isAudio } from '../components/desk/Desk'

// «Дастаҳо» барои компютер: кортҳои ранга бо муқоваҳои китобҳо
const TINTS = [
  ['#DDEBE5', '#173D35'], ['#F6E7CE', '#7A4A12'], ['#E7E2F3', '#3E3368'], ['#F3DEDA', '#7A2E22'],
  ['#DCE8F2', '#1F4363'], ['#EAE6D6', '#4E4A2C'], ['#E2EEDB', '#2F5420'], ['#F1E0EA', '#6A2A4E']
]

const DesktopCategories = () => {
  const [books, setBooks] = useState([])
  const [order, setOrder] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([getAllCategories().catch(() => []), getAllBooks().catch(() => [])]).then(([c, b]) => {
      setOrder((c || []).map((x) => String(x.name || x.categoryName || '').trim()).filter(Boolean))
      setBooks(Array.isArray(b) ? b : [])
      setLoading(false)
    })
  }, [])

  const cats = useMemo(() => {
    const map = new Map()
    books.forEach((b) => bookCategories(b).forEach((c) => {
      const e = map.get(c) || { books: [], audio: 0, reads: 0 }
      e.books.push(b); e.reads += Number(b.reads) || 0; if (isAudio(b)) e.audio += 1
      map.set(c, e)
    }))
    const names = [...new Set([...order.filter((n) => map.has(n)), ...[...map.keys()].sort((x, y) => map.get(y).books.length - map.get(x).books.length)])]
    return names.map((name) => {
      const e = map.get(name)
      const covers = [...e.books].filter(hasCover).sort((a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0)).slice(0, 3)
      return { name, count: e.books.length, audio: e.audio, covers }
    })
  }, [books, order])

  return (
    <div className="kd">
      <PageHead eyebrow="Дастаҳо" title="Ҳар мавзӯъ — як раф" sub={loading ? ' ' : `${cats.length} даста · ${books.length} китоб`} />
      {loading ? (
        <div className="kdc-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="kd-skel" style={{ height: 210, borderRadius: 24 }} />)}</div>
      ) : cats.length === 0 ? (
        <Empty icon="folder" title="Даста ёфт нашуд" text="Дастаҳо бор нашуданд. Саҳифаро нав кунед." />
      ) : (
        <div className="kdc-grid">
          {cats.map((c, i) => {
            const [bg, ink] = TINTS[i % TINTS.length]
            return (
              <Link key={c.name} to={`/books?category=${encodeURIComponent(c.name)}`} className={`kdc-card ${i < 2 ? 'big' : ''}`} style={{ '--bg': bg, '--ink2': ink }}>
                <div className="kdc-t">
                  <h3>{c.name}</h3>
                  <small>{c.count} китоб{c.audio ? ` · ${c.audio} аудио` : ''}</small>
                  <span className="kdc-go">Дидан →</span>
                </div>
                <div className="kdc-covers" aria-hidden="true">
                  {c.covers.map((b, j) => <img key={b.id} src={b.cover} alt="" loading="lazy" style={{ '--j': j }} onError={(e) => { e.currentTarget.style.display = 'none' }} />)}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default DesktopCategories
