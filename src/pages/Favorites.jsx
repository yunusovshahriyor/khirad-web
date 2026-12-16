import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById } from '../firebase/services/usersService'
import { getBookById } from '../firebase/services/booksService'
import '../styles/Favorites.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileFavorites from './MobileFavorites'

const DesktopFavorites = () => {
  const [user, setUser] = useState(null)
  const [favoriteBooks, setFavoriteBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser)
        try {
          // Гирифтани маълумоти корбар
          const userData = await getUserById(currentUser.uid)
          const favoriteBookIds = userData.favoriteBooks || []
          
          // Гирифтани маълумоти ҳамаи китобҳои favorite
          const booksPromises = favoriteBookIds.map(bookId => 
            getBookById(bookId).catch(() => null)
          )
          const books = (await Promise.all(booksPromises)).filter(book => book !== null)
          
          setFavoriteBooks(books)
        } catch (error) {
          console.error('Хатогии гирифтани китобҳои писанд:', error)
          setFavoriteBooks([])
        } finally {
          setLoading(false)
        }
      } else {
        setUser(null)
        setFavoriteBooks([])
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
      <div className="favorites-page">
        <div className="loading-state">
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="favorites-page">
        <div className="empty-state">
          <div className="empty-state-icon">
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </div>
          <h2>Барои дидани китобҳои писанд ворид шавед</h2>
          <p>Лутфан барои дидани китобҳои писанд ба ҳисоби худ ворид шавед.</p>
          <button onClick={() => navigate('/login')} className="login-button">
            Воридшавӣ
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="favorites-page">
      <div className="favorites-page-header">
        <h1 className="favorites-page-title">Писанддидаҳо</h1>
        <p className="favorites-page-description">
          Китобҳое, ки шумо ба руйхатти писанддидаҳо илова кардаед.
        </p>
      </div>

      <div className="favorites-section">
        {favoriteBooks.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </div>
            <p>Китоби писанд ҳоло нест</p>
          </div>
        )}
        {favoriteBooks.length > 0 && (
          <div className="favorites-list">
            {favoriteBooks.map((book) => (
              <Link key={book.id} to={`/book/${book.id}`} className="book-card-favorites">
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

const Favorites = () => (useIsMobile() ? <MobileFavorites /> : <DesktopFavorites />)

export default Favorites

