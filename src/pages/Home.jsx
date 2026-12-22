import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import '../styles/Home.css'
import '../styles/DesktopHome.css'
import { isFreeBook } from '../lib/pricing'
import MobileHome from './MobileHome'
import useIsMobile from '../hooks/useIsMobile'
import { getAllBooks, getBookById } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBanners } from '../firebase/services/bannersService'

const DesktopHome = () => {
  const [categories, setCategories] = useState([])
  const [allBooks, setAllBooks] = useState([])
  const [categoryBooksMap, setCategoryBooksMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [bannerBooks, setBannerBooks] = useState([])
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)
        
        // Гирифтани категорияҳо ва китобҳо бо ҳам
        let categoriesData = []
        let booksData = []
        
        try {
          categoriesData = await getAllCategories()
          console.log('Категорияҳо гирифта шуданд:', categoriesData.length)
        } catch (catErr) {
          console.error('Хатогии гирифтани категорияҳо:', catErr)
          // Агар категорияҳо гирифта нашаванд, холӣ боқӣ мемонанд
        }
        
        try {
          booksData = await getAllBooks()
          console.log('Китобҳо гирифта шуданд:', booksData.length)
        } catch (bookErr) {
          console.error('Хатогии гирифтани китобҳо:', bookErr)
          // Агар китобҳо гирифта нашаванд, холӣ боқӣ мемонанд
        }
        
        // Гирифтани баннерҳо ва китобҳои баннер
        try {
          const bannersData = await getAllBanners()
          if (bannersData && bannersData.length > 0) {
            // Функсия барои гирифтани китоб
            const fetchBookForBanner = async (banner) => {
              if (banner && banner.bookId) {
                const bookId = banner.bookId
                
                // Агар китобҳо аллакай гирифта шуда бошанд, аз онҳо пайдо кунем
                if (booksData && booksData.length > 0) {
                  const book = booksData.find(b => b.id === bookId)
                  if (book) {
                    return book
                  } else {
                    // Агар китоб дар рӯйхати гирифташуда набошад, аз база гирем
                    try {
                      const book = await getBookById(bookId)
                      return book || null
                    } catch (bookErr) {
                      console.error('Хатогии гирифтани китоби баннер:', bookErr)
                      return null
                    }
                  }
                } else {
                  // Агар китобҳо гирифта нашуда бошанд, аз база гирем
                  try {
                    const book = await getBookById(bookId)
                    return book || null
                  } catch (bookErr) {
                    console.error('Хатогии гирифтани китоби баннер:', bookErr)
                    return null
                  }
                }
              }
              return null
            }
            
            // Гирифтани ҳамаи китобҳои баннер
            const fetchedBannerBooks = []
            for (const banner of bannersData) {
              const book = await fetchBookForBanner(banner)
              if (book) {
                fetchedBannerBooks.push(book)
            }
            }
            
            setBannerBooks(fetchedBannerBooks)
          }
        } catch (bannerErr) {
          console.error('Хатогии гирифтани баннерҳо:', bannerErr)
        }
        
        setCategories(categoriesData || [])
        setAllBooks(booksData || [])
        
        // Фильтр кардани китобҳо барои ҳамаи категорияҳо дар client-side
        const booksByCategory = {}
        
        if (categoriesData && categoriesData.length > 0) {
          categoriesData.forEach(category => {
            const categoryName = category.name || category.categoryName || ''
            if (categoryName) {
              const categoryBooks = (booksData || []).filter(book => {
                const bookCategory = book.category || book.categoryName || ''
                
                // Агар bookCategory array бошад
                if (Array.isArray(bookCategory)) {
                  return bookCategory.includes(categoryName) || bookCategory.some(cat => 
                    (typeof cat === 'string' ? cat.trim() : String(cat)) === categoryName.trim()
                  )
                }
                
                // Агар bookCategory string бошад
                if (typeof bookCategory === 'string') {
                return bookCategory === categoryName || bookCategory.trim() === categoryName.trim()
                }
                
                return false
              })
              booksByCategory[categoryName] = categoryBooks || []
            }
          })
        } else {
          // Агар категорияҳо вуҷуд надошта бошанд, китобҳоро бо категорияи худ намоиш диҳем
          if (booksData && booksData.length > 0) {
            const uncategorizedBooks = booksData.filter(book => {
              const bookCategory = book.category || book.categoryName || ''
              
              // Агар bookCategory array бошад
              if (Array.isArray(bookCategory)) {
                return bookCategory.length === 0
              }
              
              // Агар bookCategory string бошад
              if (typeof bookCategory === 'string') {
              return !bookCategory || bookCategory.trim() === ''
              }
              
              return !bookCategory
            })
            
            // Агар китобҳои бе категория вуҷуд дошта бошанд
            if (uncategorizedBooks.length > 0) {
              booksByCategory['Китобҳо'] = uncategorizedBooks
            }
            
            // Китобҳоро бо категорияи худ гурӯҳбандӣ кунем
            booksData.forEach(book => {
              const bookCategory = book.category || book.categoryName || ''
              
              // Агар bookCategory array бошад
              if (Array.isArray(bookCategory) && bookCategory.length > 0) {
                bookCategory.forEach(cat => {
                  const catName = typeof cat === 'string' ? cat.trim() : String(cat)
                  if (catName) {
                    if (!booksByCategory[catName]) {
                      booksByCategory[catName] = []
                    }
                    booksByCategory[catName].push(book)
                  }
                })
              } 
              // Агар bookCategory string бошад
              else if (typeof bookCategory === 'string' && bookCategory.trim() !== '') {
                if (!booksByCategory[bookCategory]) {
                  booksByCategory[bookCategory] = []
                }
                booksByCategory[bookCategory].push(book)
              }
            })
            
            // Категорияҳоро аз китобҳо сохта, барои намоиш додан тайёр мекунем
            const uniqueCategories = Object.keys(booksByCategory).map((catName, index) => ({
              id: index + 1,
              name: catName
            }))
            setCategories(uniqueCategories)
          }
        }
        
        setCategoryBooksMap(booksByCategory)
        
        // Агар ҳамаи маълумот холӣ бошад
        if ((!categoriesData || categoriesData.length === 0) && (!booksData || booksData.length === 0)) {
          setError('Китобҳо ё категорияҳо ёфт нашуд. Лутфан маълумоти Firebase-ро санҷед.')
        }
        
      } catch (err) {
        console.error('Хатогии гирифтани маълумот:', err)
        setError('Хатогии гирифтани маълумот. Лутфан баъдтар такрор кунед.')
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Auto-play функсия барои баннерҳо
  useEffect(() => {
    if (bannerBooks.length <= 1) return

    const interval = setInterval(() => {
      setCurrentBannerIndex((prevIndex) => (prevIndex + 1) % bannerBooks.length)
    }, 5000) // 5 сония

    return () => clearInterval(interval)
  }, [bannerBooks.length])

  const renderStars = (rating) => {
    // Барои таъмини дуруст кор кардан, rating-ро дар байни 0 ва 5 маҳдуд мекунем
    const normalizedRating = Math.max(0, Math.min(5, rating || 0))
    const fullStars = Math.floor(normalizedRating)
    const hasHalfStar = normalizedRating % 1 >= 0.5
    const emptyStars = Math.max(0, 5 - fullStars - (hasHalfStar ? 1 : 0))
    
    return (
      <>
        {'★'.repeat(fullStars)}
        {hasHalfStar && '☆'}
        {'☆'.repeat(emptyStars)}
      </>
    )
  }

  const hasCover = (b) => b?.cover && b.cover !== '/api/placeholder/120/180'
  const isAudio = (b) => Array.isArray(b?.audioTracks) && b.audioTracks.length > 0
  const audioCount = allBooks.filter(isAudio).length
  // Китобҳои қаҳрамон: аввал баннерҳо, вагарна китобҳои бештар хондашуда бо муқова
  const heroBooks = (bannerBooks.length ? bannerBooks : [...allBooks].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0)))
    .filter(hasCover).slice(0, 5)
  const hi = heroBooks.length ? currentBannerIndex % heroBooks.length : 0
  const featured = heroBooks[hi]
  const fan = heroBooks.length ? [0, 1, 2].map((k) => heroBooks[(hi + k) % heroBooks.length]).filter(Boolean) : []
  const shelves = categories
    .map((c) => ({ name: c.name || c.categoryName || '', books: categoryBooksMap[c.name || c.categoryName || ''] || [] }))
    .filter((c) => c.name && c.books.length)

  const BookCard = ({ book }) => {
    const free = isFreeBook(book)
    return (
      <Link to={`/book/${book.id}`} className="dh-card">
        <div className="dh-cover">
          {hasCover(book) ? <img src={book.cover} alt={book.title} loading="lazy" /> : (
            <div className="dh-cover-ph"><span>{(book.title || '?').slice(0, 1)}</span></div>
          )}
          {isAudio(book) && (
            <span className="dh-badge-audio" title="Аудиокитоб">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z" /></svg>
            </span>
          )}
        </div>
        <div className="dh-card-body">
          <h3>{book.title || 'Номи китоб'}</h3>
          {book.author && <p>{book.author}</p>}
          <span className={`dh-price ${free ? 'free' : ''}`}>{free ? 'Ройгон' : `${book.price} смн`}</span>
        </div>
      </Link>
    )
  }

  if (loading) {
    return (
      <div className="dh">
        <div className="dh-hero dh-skel" />
        {[0, 1].map((i) => (
          <div key={i} className="dh-shelf">
            <div className="dh-skel dh-skel-title" />
            <div className="dh-row">{[0, 1, 2, 3, 4, 5].map((k) => <div key={k} className="dh-skel dh-skel-card" />)}</div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="dh">
      {/* Қаҳрамон */}
      <section className="dh-hero">
        <div className="dh-hero-text">
          <span className="dh-kicker">Китобхонаи рақамии тоҷикӣ</span>
          <h1>Хонед ва гӯш кунед —<br />ҳар ҷо ва ҳар вақт</h1>
          <p>
            {allBooks.length ? `${allBooks.length} китоб` : 'Китобҳо'}{audioCount ? ` ва ${audioCount} аудиокитоб` : ''} бо забони тоҷикӣ:
            адабиёти классикӣ, рушди шахсият, китобҳои кӯдакон ва бисёр дигар.
          </p>
          <div className="dh-hero-actions">
            <Link to="/books" className="dh-btn primary">Ҳамаи китобҳо</Link>
            {audioCount > 0 && <Link to="/books?format=audio" className="dh-btn ghost">Аудиокитобҳо</Link>}
            <Link to="/subscription" className="dh-btn link">Обуна ›</Link>
          </div>
        </div>
        {featured && (
          <div className="dh-hero-art">
            <Link to={`/book/${featured.id}`} className="dh-fan" aria-label={featured.title}>
              {fan.slice().reverse().map((b, i, arr) => (
                <img key={`${b.id}-${hi}`} src={b.cover} alt="" className={`dh-fan-${arr.length - 1 - i}`} />
              ))}
            </Link>
            <div className="dh-hero-caption">
              <b>{featured.title}</b>
              {featured.author && <span>{featured.author}</span>}
            </div>
            {heroBooks.length > 1 && (
              <div className="dh-dots">
                {heroBooks.map((b, i) => (
                  <button key={b.id} type="button" className={i === hi ? 'on' : ''} onClick={() => setCurrentBannerIndex(i)} aria-label={`Китоби ${i + 1}`} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Дастаҳо */}
      {shelves.length > 1 && (
        <nav className="dh-chips" aria-label="Дастаҳо">
          {shelves.map((c) => (
            <a key={c.name} href={`#shelf-${encodeURIComponent(c.name)}`} onClick={(e) => {
              e.preventDefault()
              document.getElementById(`shelf-${c.name}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}>{c.name}<small>{c.books.length}</small></a>
          ))}
        </nav>
      )}

      {error && <p className="dh-error">{error}</p>}

      {/* Рафҳои китоб */}
      {shelves.map((c) => (
        <section key={c.name} id={`shelf-${c.name}`} className="dh-shelf">
          <div className="dh-shelf-head">
            <h2>{c.name}</h2>
            <Link to={`/books?category=${encodeURIComponent(c.name)}`}>Ҳама {c.books.length} ›</Link>
          </div>
          <div className="dh-row">
            {c.books.map((book) => <BookCard key={book.id} book={book} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

// Дар телефон саҳифаи асосии мобилӣ, дар компютер ҳамон саҳифаи пештара
const Home = () => (useIsMobile() ? <MobileHome /> : <DesktopHome />)

export default Home