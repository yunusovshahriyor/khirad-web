import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById } from '../firebase/services/usersService'
import { getBookById } from '../firebase/services/booksService'
import '../styles/Bookmarks.css'
import useIsMobile from '../hooks/useIsMobile'
import DesktopLibrary from './DesktopLibrary'

const OldBookmarks = () => {
  const [user, setUser] = useState(null)
  const [bookmarkedBooks, setBookmarkedBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser)
        try {
          // Гирифтани маълумоти корбар
          const userData = await getUserById(currentUser.uid)
          const bookmarkedBookIds = userData.bookmarks || []
          
          // Гирифтани маълумоти ҳамаи китобҳои bookmark
          const booksPromises = bookmarkedBookIds.map(bookId => 
            getBookById(bookId).catch(() => null)
          )
          const books = (await Promise.all(booksPromises)).filter(book => book !== null)
          
          setBookmarkedBooks(books)
        } catch (error) {
          console.error('Хатогии гирифтани китобҳои нигоҳдошта:', error)
          setBookmarkedBooks([])
        } finally {
          setLoading(false)
        }
      } else {
        setUser(null)
        setBookmarkedBooks([])
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  const renderStars = (rating) => {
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
      <div className="bookmarks-page">
        <div className="loading-state">
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="bookmarks-page">
        <div className="empty-state">
          <div className="empty-state-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <h2>Барои дидани китобҳои нигоҳдошта ворид шавед</h2>
          <p>Лутфан барои дидани китобҳои нигоҳдошта ба ҳисоби худ ворид шавед.</p>
          <button onClick={() => navigate('/login')} className="login-button">
            Воридшавӣ
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bookmarks-page">
      <div className="bookmarks-page-header">
        <h1 className="bookmarks-page-title">Нигоҳдоштаҳо</h1>
        <p className="bookmarks-page-description">
          Китобҳое, ки шумо онҳоро нигоҳ доштаед
        </p>
      </div>

      <div className="bookmarks-section">
        {bookmarkedBooks.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <p>Китоби нигоҳдошта ҳоло нест</p>
          </div>
        )}
        {bookmarkedBooks.length > 0 && (
          <div className="bookmarks-list">
            {bookmarkedBooks.map((book) => (
              <Link key={book.id} to={`/book/${book.id}`} className="book-card-bookmarks">
                <div className="book-cover-container">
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
                  {book.rating && (
                    <div className="book-rating-badge">
                      <div className="book-rating-badge-stars">{renderStars(book.rating)}</div>
                      <span className="book-rating-badge-value">{book.rating?.toFixed(1) || '0.0'}</span>
                    </div>
                  )}
                </div>
                <div className="book-info-container">
                  <h3 className="book-title">{book.title || 'Номи китоб'}</h3>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

const Bookmarks = () => (useIsMobile() ? <OldBookmarks /> : <DesktopLibrary tab="saved" />)

export default Bookmarks

