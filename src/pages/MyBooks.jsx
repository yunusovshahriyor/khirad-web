import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById } from '../firebase/services/usersService'
import { getBookById } from '../firebase/services/booksService'
import { BookCard } from './MobileHome'
import '../styles/MobileHome.css'
import '../styles/MyBooks.css'
import useIsMobile from '../hooks/useIsMobile'
import DesktopLibrary from './DesktopLibrary'

// «Китобҳои ман»: харидашуда, нигоҳдошта ва хондашуда

const TABS = [
  { id: 'purchased', label: 'Харидашуда', empty: 'Шумо ҳанӯз китоб нахаридаед.' },
  { id: 'saved', label: 'Нигоҳдошта', empty: 'Китобҳои нигоҳдоштаи шумо дар ин ҷо пайдо мешаванд.' },
  { id: 'history', label: 'Хондашуда', empty: 'Китобҳое, ки мехонед, дар ин ҷо нигоҳ дошта мешаванд.' }
]

const loadBooks = async (ids) => {
  const unique = [...new Set(ids.filter(Boolean))]
  const books = await Promise.all(unique.map((id) => getBookById(id).catch(() => null)))
  return books.filter((b) => b && b.id)
}

const MobileMyBooks = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState(() => {
    const requested = searchParams.get('tab')
    return TABS.some((t) => t.id === requested) ? requested : 'purchased'
  })
  const [loading, setLoading] = useState(true)
  const [signedIn, setSignedIn] = useState(false)
  const [lists, setLists] = useState({ purchased: [], saved: [], history: [] })

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setSignedIn(Boolean(user))
      if (!user) {
        setLists({ purchased: [], saved: [], history: [] })
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const data = (await getUserById(user.uid)) || {}
        const historyIds = [...(data.readingHistory || [])]
          .sort((a, b) => {
            const ta = a?.lastReadAt?.seconds ?? (a?.lastReadAt ? new Date(a.lastReadAt).getTime() / 1000 : 0)
            const tb = b?.lastReadAt?.seconds ?? (b?.lastReadAt ? new Date(b.lastReadAt).getTime() / 1000 : 0)
            return tb - ta
          })
          .map((item) => (typeof item === 'string' ? item : item?.bookId))
        const [purchased, saved, history] = await Promise.all([
          loadBooks(data.purchasedBooks || []),
          loadBooks(data.bookmarks || []),
          loadBooks(historyIds)
        ])
        setLists({ purchased, saved, history })
      } catch (err) {
        console.error('Хатогии гирифтани китобҳои ман:', err)
      } finally {
        setLoading(false)
      }
    })
    return () => unsubscribe()
  }, [])

  const current = TABS.find((t) => t.id === tab)
  const books = lists[tab]

  return (
    <div className="mobile-home my-books">
      <header className="mh-appbar">
        <h1 className="mh-brand">Китобҳои ман</h1>
      </header>

      {!loading && !signedIn ? (
        <div className="mh-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
          </svg>
          <h3>Ба ҳисоби худ ворид шавед</h3>
          <p>Китобҳои харидашуда ва нигоҳдоштаи шумо дар ин ҷо ҷамъ мешаванд.</p>
          <button type="button" onClick={() => navigate('/login')}>Воридшавӣ</button>
        </div>
      ) : (
        <>
          <div className="mb-segment" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'on' : ''}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {!loading && lists[t.id].length > 0 && <span>{lists[t.id].length}</span>}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="mh-grid mb-grid">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i}>
                  <div className="mh-sk mh-sk-cover" />
                  <div className="mh-sk mh-sk-line" />
                  <div className="mh-sk mh-sk-line short" />
                </div>
              ))}
            </div>
          ) : books.length > 0 ? (
            <div className="mh-grid mb-grid">
              {books.map((book) => <BookCard key={book.id} book={book} />)}
            </div>
          ) : (
            <div className="mh-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
              </svg>
              <h3>Ҳоло холӣ аст</h3>
              <p>{current.empty}</p>
              <button type="button" onClick={() => navigate('/')}>Ба китобхона</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const MyBooks = () => {
  const [searchParams] = useSearchParams()
  if (useIsMobile()) return <MobileMyBooks />
  return <DesktopLibrary tab={searchParams.get('tab') === 'history' ? 'history' : searchParams.get('tab') === 'saved' ? 'saved' : 'purchased'} />
}

export default MyBooks
