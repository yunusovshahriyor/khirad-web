import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById, removeFromFavorites, removeFromBookmarks } from '../firebase/services/usersService'
import { getBookById, decrementBookFavorite, decrementBookBookmark } from '../firebase/services/booksService'
import { BookCard, PageHead, Empty, GridSkeleton, Ico } from '../components/desk/Desk'

// «Китобхонаи ман» барои компютер: харидашуда, писандида, нигоҳдошта, хондашуда
const TABS = [
  { id: 'purchased', label: 'Харидашуда', path: '/my-books', icon: 'book', empty: 'Шумо ҳанӯз китоб нахаридаед. Китобҳои харидаатон дар ин ҷо абадӣ мемонанд.' },
  { id: 'favorites', label: 'Писандида', path: '/favorites', icon: 'heart', empty: 'Дар саҳифаи китоб тугмаи «Писандидан»-ро пахш кунед, то он дар ин ҷо пайдо шавад.' },
  { id: 'saved', label: 'Нигоҳдошта', path: '/bookmarks', icon: 'mark', empty: 'Китобҳоеро, ки баъдтар хондан мехоҳед, бо тугмаи «Нигоҳ доштан» дар ин ҷо ҷамъ кунед.' },
  { id: 'history', label: 'Хондашуда', path: '/my-books?tab=history', icon: 'book', empty: 'Китобҳое, ки мехонед ё гӯш мекунед, дар ин ҷо нигоҳ дошта мешаванд.' }
]
const EMPTY = { purchased: [], favorites: [], saved: [], history: [] }

const loadBooks = async (ids) => {
  const unique = [...new Set((ids || []).filter(Boolean))]
  const books = await Promise.all(unique.map((id) => getBookById(id).catch(() => null)))
  return books.filter((b) => b && b.id)
}
const ts = (v) => v?.seconds ?? (v ? new Date(v).getTime() / 1000 : 0)

const DesktopLibrary = ({ tab = 'purchased' }) => {
  const navigate = useNavigate()
  const [uid, setUid] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lists, setLists] = useState(EMPTY)

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setUid(user?.uid || null)
    if (!user) { setLists(EMPTY); setLoading(false); return }
    setLoading(true)
    try {
      const d = (await getUserById(user.uid)) || {}
      const historyIds = [...(d.readingHistory || [])]
        .sort((a, b) => ts(b?.lastReadAt) - ts(a?.lastReadAt))
        .map((x) => (typeof x === 'string' ? x : x?.bookId))
      const [purchased, favorites, saved, history] = await Promise.all([
        loadBooks(d.purchasedBooks), loadBooks(d.favoriteBooks), loadBooks(d.bookmarks), loadBooks(historyIds)
      ])
      setLists({ purchased, favorites, saved, history })
    } catch (e) {
      console.error('Хатогии гирифтани китобхонаи ман:', e)
    } finally {
      setLoading(false)
    }
  }), [])

  const current = TABS.find((t) => t.id === tab) || TABS[0]
  const books = lists[current.id]
  const total = useMemo(() => new Set([...lists.purchased, ...lists.favorites, ...lists.saved, ...lists.history].map((b) => b.id)).size, [lists])

  const remove = (book) => {
    if (!uid) return
    const key = current.id
    setLists((l) => ({ ...l, [key]: l[key].filter((b) => b.id !== book.id) }))
    const op = key === 'favorites'
      ? Promise.all([removeFromFavorites(uid, book.id), decrementBookFavorite(book.id)])
      : Promise.all([removeFromBookmarks(uid, book.id), decrementBookBookmark(book.id)])
    op.catch((e) => {
      console.error('Хатогии хориҷ кардан:', e)
      setLists((l) => ({ ...l, [key]: [book, ...l[key]] }))
    })
  }

  if (!loading && !uid) {
    return (
      <div className="kd">
        <PageHead eyebrow="Китобхонаи ман" title={current.label} />
        <Empty icon={current.icon} title="Ба ҳисоби худ ворид шавед"
          text="Китобҳои харидашуда, писандида ва нигоҳдоштаи шумо дар ин ҷо ҷамъ мешаванд — дар сайт ва дар барномаи Android."
          action={<button type="button" className="kd-btn" onClick={() => navigate('/login')}>Воридшавӣ</button>} />
      </div>
    )
  }

  const removable = current.id === 'favorites' || current.id === 'saved'
  return (
    <div className="kd">
      <PageHead eyebrow="Китобхонаи ман" title="Рафи шахсии шумо" sub={loading ? ' ' : total ? `${total} китоб дар китобхонаи шумо` : 'Ҳоло холӣ аст — аз китобхона китоб интихоб кунед'}>
        <Link to="/books" className="kd-btn ghost">Ба китобхона</Link>
      </PageHead>
      <div className="kdl-tabs" role="tablist">
        {TABS.map((t) => (
          <Link key={t.id} to={t.path} role="tab" aria-selected={t.id === current.id} className={t.id === current.id ? 'on' : ''} replace>
            <Ico n={t.icon} />{t.label}{!loading && lists[t.id].length > 0 && <small>{lists[t.id].length}</small>}
          </Link>
        ))}
      </div>
      {loading ? <GridSkeleton n={6} /> : books.length === 0 ? (
        <Empty icon={current.icon} title="Ҳоло холӣ аст" text={current.empty}
          action={<Link to="/books" className="kd-btn">Интихоби китоб</Link>} />
      ) : (
        <div className="kd-grid">
          {books.map((b) => (
            <BookCard key={b.id} book={b}>
              {removable && (
                <button type="button" className="kd-card-x" onClick={() => remove(b)} title="Хориҷ кардан" aria-label={`«${b.title}»-ро хориҷ кардан`}><Ico n="x" /></button>
              )}
            </BookCard>
          ))}
        </div>
      )}
    </div>
  )
}

export default DesktopLibrary
