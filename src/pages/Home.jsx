import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import '../styles/Home.css'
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

  if (loading) {
    return (
      <div className="home-container">
        <div className="loading">Дар ҳоли боргирӣ...</div>
      </div>
    )
  }

  return (
    <div className="home-container">
      <div className="home-main">
        {/* Welcome Banner */}
        {bannerBooks.length > 0 ? (
          <div className="banner-slider-container">
            <Link
              to={`/book/${bannerBooks[currentBannerIndex]?.id || ''}`}
              className="welcome-banner"
            >
            <div className="banner-content">
                <div className="banner-greeting banner-text-slide">
                  {bannerBooks[currentBannerIndex]?.title || 'Номи китоб'}
                </div>
                <p className="banner-description banner-text-slide">
                  {bannerBooks[currentBannerIndex]?.description || bannerBooks[currentBannerIndex]?.author || 'Маълумоти китоб'}
              </p>
              <button className="learn-more-btn">Маълумоти бештар</button>
            </div>
            <div className="banner-illustrations">
                {bannerBooks[currentBannerIndex]?.cover && bannerBooks[currentBannerIndex]?.cover !== '/api/placeholder/120/180' ? (
                  <img 
                    src={bannerBooks[currentBannerIndex].cover} 
                    alt={bannerBooks[currentBannerIndex].title} 
                    className="banner-book-image banner-image-slide"
                    key={`main-${currentBannerIndex}`}
                  />
              ) : (
                  <div className="banner-book-placeholder banner-image-slide">
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
              )}
                {/* Китобҳои навбатӣ барои намоиш додан */}
                {(() => {
                  const nextIndex = (currentBannerIndex + 1) % bannerBooks.length
                  const nextBook = bannerBooks[nextIndex]
                  return nextBook && nextBook.cover && nextBook.cover !== '/api/placeholder/120/180' ? (
                    <img 
                      src={nextBook.cover} 
                      alt={nextBook.title} 
                      className="banner-book-image banner-book-image-second banner-image-slide"
                      key={`second-${nextIndex}`}
                    />
                  ) : nextBook ? (
                    <div className="banner-book-placeholder banner-image-slide">
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
                  ) : null
                })()}
                {(() => {
                  const thirdIndex = (currentBannerIndex + 2) % bannerBooks.length
                  const thirdBook = bannerBooks[thirdIndex]
                  return thirdBook && thirdBook.cover && thirdBook.cover !== '/api/placeholder/120/180' ? (
                    <img 
                      src={thirdBook.cover} 
                      alt={thirdBook.title} 
                      className="banner-book-image banner-book-image-third banner-image-slide"
                      key={`third-${thirdIndex}`}
                    />
                  ) : thirdBook ? (
                    <div className="banner-book-placeholder banner-image-slide">
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
                  ) : null
                })()}
              </div>
              {/* Индикаторҳои нуқта дохили баннер */}
              {bannerBooks.length > 1 && (
                <div className="banner-dots">
                  {bannerBooks.map((_, index) => (
                    <button
                      key={index}
                      className={`banner-dot ${index === currentBannerIndex ? 'active' : ''}`}
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setCurrentBannerIndex(index)
                      }}
                      aria-label={`Баннери ${index + 1}`}
                    />
                  ))}
            </div>
              )}
          </Link>
          </div>
        ) : (
          <div className="welcome-banner">
            <div className="banner-content">
              <div className="banner-greeting">Hi, Irham Muhammad Shidiq.</div>
              <p className="banner-description">
                The library serves as a welcoming home for knowledge seekers and avid readers alike.
              </p>
              <button className="learn-more-btn">Learn more</button>
            </div>
            <div className="banner-illustrations">
              <div className="illustration-stack">
                <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                </svg>
              </div>
              <div className="illustration-shelf">
                <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                  <line x1="3" y1="9" x2="21" y2="9"></line>
                </svg>
              </div>
            </div>
          </div>
        )}

        {/* Categories Sections */}
        {categories.map((category) => {
          const categoryName = category.name || category.categoryName || ''
          const categoryBooks = categoryBooksMap[categoryName] || []
          
          if (categoryBooks.length === 0) return null
          
          return (
            <div key={category.id || categoryName} className="books-section">
              <div className="section-header">
                <h2 className="section-title">{categoryName}</h2>
                <Link to={`/books?category=${encodeURIComponent(categoryName)}`} className="view-all-link">Ҳама...</Link>
              </div>
              <div className="books-grid">
                {categoryBooks.map((book) => (
                  <Link key={book.id} to={`/book/${book.id}`} className="book-card-popular">
                    <div className="book-cover-wrapper">
                      {book.cover && book.cover !== '/api/placeholder/120/180' ? (
                        <img src={book.cover} alt={book.title} className="book-cover-image" />
                      ) : (
                      <div className="book-placeholder">
                        <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                        </svg>
                        </div>
                      )}
                      <div className="book-rating-overlay">
                        <div className="book-rating-stars">
                          {renderStars(book.rating)}
                        </div>
                        <span className="book-rating-value">{book.rating?.toFixed(1) || '0.0'}</span>
                      </div>
                    </div>
                    <div className="book-info">
                      <h3 className="book-title">{book.title || 'Номи китоб'}</h3>
                      <p className="book-author">{book.author || 'Муаллиф'}</p>
                      {book.price && (
                        <div className="book-price">
                          <span className="book-price-value">{book.price}</span>
                          <span className="book-price-currency">смн</span>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Дар телефон саҳифаи асосии мобилӣ, дар компютер ҳамон саҳифаи пештара
const Home = () => (useIsMobile() ? <MobileHome /> : <DesktopHome />)

export default Home