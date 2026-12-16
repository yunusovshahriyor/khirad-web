import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById, removeFromFavorites } from '../firebase/services/usersService'
import { getBookById, decrementBookFavorite } from '../firebase/services/booksService'
import { isAudioBook, Cover, PriceTag } from './MobileHome'
import { hasPdf } from './MobileSearch'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileSearch.css'
import '../styles/MobileFavorites.css'

// «Писанддидаҳо»: рӯйхати китобҳои писандида бо имкони нест кардан ва бекор кардани он

const UNDO_MS = 4000

const FILTERS = [
  { id: 'all', label: 'Ҳама' },
  { id: 'pdf', label: 'Китобҳо', test: (b) => hasPdf(b) || !isAudioBook(b) },
  { id: 'audio', label: 'Аудиокитобҳо', test: isAudioBook }
]

const Icon = {
  heart: (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3 4.5 6.6 4.5c2 0 3.4 1.1 4.2 2.3l1.2 1.6 1.2-1.6c.8-1.2 2.2-2.3 4.2-2.3 3.6 0 5.7 3.6 4.2 7.1C19.5 16.4 12 21 12 21z" /></svg>
  ),
  heartOutline: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3 4.5 6.6 4.5c2 0 3.4 1.1 4.2 2.3l1.2 1.6 1.2-1.6c.8-1.2 2.2-2.3 4.2-2.3 3.6 0 5.7 3.6 4.2 7.1C19.5 16.4 12 21 12 21z" /></svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
  )
}

const MobileFavorites = () => {
  const navigate = useNavigate()
  const [userId, setUserId] = useState(null)
  const [signedIn, setSignedIn] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [books, setBooks] = useState([])
  const [filter, setFilter] = useState('all')
  const [pending, setPending] = useState(null) // { book, index }
  const timerRef = useRef(null)
  const pendingRef = useRef(null)
  const userRef = useRef(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setSignedIn(Boolean(user))
      setUserId(user?.uid || null)
      userRef.current = user?.uid || null
      if (!user) {
        setBooks([])
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const data = (await getUserById(user.uid)) || {}
        // Охирин илова шуда — дар боло
        const ids = [...new Set((data.favoriteBooks || []).filter(Boolean))].reverse()
        const loaded = await Promise.all(ids.map((id) => getBookById(id).catch(() => null)))
        setBooks(loaded.filter((b) => b && b.id))
        setError(false)
      } catch (err) {
        console.error('Хатогии гирифтани писанддидаҳо:', err)
        setError(true)
      } finally {
        setLoading(false)
      }
    })
    return () => unsubscribe()
  }, [])

  // Нест карданро дар пойгоҳ иҷро мекунад (пас аз гузаштани вақти «Бекор кардан»)
  const commitRemoval = (item) => {
    const uid = userRef.current
    if (!item || !uid) return
    removeFromFavorites(uid, item.book.id)
      .then(() => decrementBookFavorite?.(item.book.id))
      .catch((err) => console.error('Хатогии нест кардан аз писанддидаҳо:', err))
  }

  const flushPending = () => {
    clearTimeout(timerRef.current)
    if (pendingRef.current) commitRemoval(pendingRef.current)
    pendingRef.current = null
  }

  // Ҳангоми баромадан аз саҳифа амали нотамомро анҷом медиҳем
  useEffect(() => () => flushPending(), [])

  const handleRemove = (book) => {
    tapHaptic()
    flushPending()
    const index = books.findIndex((b) => b.id === book.id)
    const item = { book, index }
    pendingRef.current = item
    setPending(item)
    setBooks((prev) => prev.filter((b) => b.id !== book.id))
    timerRef.current = setTimeout(() => {
      commitRemoval(item)
      pendingRef.current = null
      setPending(null)
    }, UNDO_MS)
  }

  const handleUndo = () => {
    const item = pendingRef.current
    clearTimeout(timerRef.current)
    pendingRef.current = null
    setPending(null)
    if (!item) return
    setBooks((prev) => {
      const next = [...prev]
      next.splice(Math.min(item.index, next.length), 0, item.book)
      return next
    })
  }

  const audioCount = books.filter(isAudioBook).length
  const showFilters = audioCount > 0 && audioCount < books.length
  const activeFilter = showFilters ? filter : 'all'
  const test = FILTERS.find((f) => f.id === activeFilter)?.test
  const visible = test ? books.filter(test) : books

  return (
    <div className="mobile-home mobile-favorites">
      <header className="mh-appbar fv-appbar">
        <div>
          <h1 className="mh-brand">Писанддидаҳо</h1>
          {signedIn && !loading && books.length > 0 && (
            <p className="fv-subtitle">{books.length} китоб</p>
          )}
        </div>
      </header>

      {showFilters && (
        <div className="ms-filters fv-filters" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === f.id}
              className={`ms-filter ${activeFilter === f.id ? 'active' : ''}`}
              onClick={() => { if (activeFilter !== f.id) tapHaptic(); setFilter(f.id) }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="fv-list">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="fv-card ms-skel">
              <div className="ms-skel-cover fv-skel-cover" />
              <div className="fv-body">
                <div className="ms-skel-line" style={{ width: '75%' }} />
                <div className="ms-skel-line" style={{ width: '50%' }} />
                <div className="ms-skel-line" style={{ width: '35%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : !signedIn ? (
        <div className="fv-empty">
          <div className="fv-empty-art">{Icon.heartOutline}</div>
          <h3>Ба ҳисоби худ ворид шавед</h3>
          <p>Китобҳои писандидаи шумо дар ин ҷо нигоҳ дошта мешаванд ва дар ҳамаи дастгоҳҳо дастрасанд.</p>
          <button type="button" className="fv-btn" onClick={() => navigate('/login')}>Воридшавӣ</button>
        </div>
      ) : error ? (
        <div className="fv-empty">
          <div className="fv-empty-art">{Icon.heartOutline}</div>
          <h3>Писанддидаҳо бор нашуданд</h3>
          <p>Пайвастшавиро тафтиш кунед ва саҳифаро аз боло ба поён кашед.</p>
        </div>
      ) : books.length === 0 ? (
        <div className="fv-empty">
          <div className="fv-empty-art">{Icon.heartOutline}</div>
          <h3>Ҳоло китоби писандида нест</h3>
          <p>Дар саҳифаи китоб тугмаи ♡-ро пахш кунед, то он дар ин ҷо пайдо шавад.</p>
          <button type="button" className="fv-btn" onClick={() => navigate('/')}>Ба китобхона</button>
        </div>
      ) : (
        <div className="fv-list">
          {visible.map((book) => {
            const audio = isAudioBook(book)
            const pdf = hasPdf(book)
            return (
              <div key={book.id} className="fv-card">
                <Link to={`/book/${book.id}`} className="fv-link">
                  <Cover book={book} className="fv-cover" />
                  <div className="fv-body">
                    <div className="fv-title">{book.title || 'Бе ном'}</div>
                    <div className="fv-author">{book.author || 'Муаллиф номаълум'}</div>
                    <div className="fv-meta">
                      {(pdf || !audio) && <span className="ms-chip">PDF</span>}
                      {audio && <span className="ms-chip ms-chip-audio">Аудио</span>}
                      {Number(book.rating) > 0 && (
                        <span className="ms-rating">{Icon.star}{Number(book.rating).toFixed(1)}</span>
                      )}
                    </div>
                    <div className="fv-foot">
                      <PriceTag price={book.price} />
                      <span className="fv-open">{audio && !pdf ? 'Гӯш кардан' : 'Хондан'}</span>
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  className="fv-heart"
                  onClick={() => handleRemove(book)}
                  aria-label={`«${book.title || 'Китоб'}»-ро аз писанддидаҳо нест кардан`}
                >
                  {Icon.heart}
                </button>
              </div>
            )
          })}
          {visible.length === 0 && (
            <p className="fv-none">Дар ин формат китоби писандида нест.</p>
          )}
        </div>
      )}

      {pending && userId && (
        <div className="fv-snack" role="status">
          <span>Аз писанддидаҳо нест шуд</span>
          <button type="button" onClick={handleUndo}>Бекор кардан</button>
        </div>
      )}
    </div>
  )
}

export default MobileFavorites
