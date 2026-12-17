import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import '../styles/Books.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileBooks from './MobileBooks'
import { getAllBooks } from '../firebase/services/booksService'
import { getAuthorByName } from '../firebase/services/authorsService'
import { getAllCategories } from '../firebase/services/categoriesService'

const DesktopBooks = () => {
  const [searchParams] = useSearchParams()
  const categoryParam = searchParams.get('category')
  const authorParam = searchParams.get('author')
  const [books, setBooks] = useState([])
  const [author, setAuthor] = useState(null)
  const [category, setCategory] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isAuthorInfoExpanded, setIsAuthorInfoExpanded] = useState(false)
  const [isCategoryInfoExpanded, setIsCategoryInfoExpanded] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const fetchBooks = async () => {
      try {
        setLoading(true)
        
        // Гирифтани маълумоти муаллиф агар authorParam мавҷуд бошад
        setIsAuthorInfoExpanded(false) // Reset кардани ҳолат ҳангоми тағйир
        if (authorParam) {
          try {
            const authorData = await getAuthorByName(authorParam)
            setAuthor(authorData)
          } catch (error) {
            console.error('Хатогии гирифтани маълумоти муаллиф:', error)
            setAuthor(null)
          }
        } else {
          setAuthor(null)
        }
        
        // Гирифтани маълумоти категория агар categoryParam мавҷуд бошад
        setIsCategoryInfoExpanded(false) // Reset кардани ҳолат ҳангоми тағйир
        if (categoryParam) {
          try {
            const categoriesData = await getAllCategories()
            const categoryData = categoriesData.find(cat => 
              (cat.name || cat.categoryName || '') === categoryParam
            )
            setCategory(categoryData || null)
          } catch (error) {
            console.error('Хатогии гирифтани маълумоти категория:', error)
            setCategory(null)
          }
        } else {
          setCategory(null)
        }
        
        const allBooks = await getAllBooks()
        const formatParam = searchParams.get('format')
        
        let filteredBooks = allBooks
        
        // Фильтр кардани китобҳо барои категорияи муайян
        if (categoryParam) {
          filteredBooks = filteredBooks.filter(book => 
            book.category === categoryParam || book.categoryName === categoryParam
          )
        }
        
        // Фильтр кардани китобҳо барои муаллифи муайян
        if (authorParam) {
          filteredBooks = filteredBooks.filter(book => {
            const bookAuthor = book.author || ''
            return bookAuthor === authorParam || bookAuthor.trim() === authorParam.trim()
          })
        }
        
        // Фильтр кардани китобҳо барои format-и муайян
        if (formatParam === 'audio') {
          filteredBooks = filteredBooks.filter(book => {
            const bookFormat = book.format || ''
            // Санҷидани форматҳо: "PDF ва Аудио" ё "Аудио"
            return bookFormat.includes('Аудио') || bookFormat === 'PDF ва Аудио'
          })
        }
        
        setBooks(filteredBooks)
      } catch (error) {
        console.error('Хатогии гирифтани китобҳо:', error)
        setBooks([])
      } finally {
        setLoading(false)
      }
    }

    fetchBooks()
  }, [categoryParam, authorParam, searchParams])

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
      <div className="books-page">
        <div className="loading-state">
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="books-page">
      {/* Маълумоти категория */}
      {categoryParam && category && (
        <div className="category-info-section">
          <div className="category-info-content">
            <div className="category-image-wrapper">
              {category.image || category.imageUrl ? (
                <img 
                  src={category.image || category.imageUrl} 
                  alt={category.name || categoryParam} 
                  className="category-main-image"
                />
              ) : (
                <div className="category-main-placeholder">
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                  </svg>
                </div>
              )}
            </div>
            <div className="category-details">
              <h2 className="category-main-name">{category.name || categoryParam}</h2>
              {books.length > 0 && (
                <p className="category-books-count">
                  {books.length} {books.length === 1 ? 'китоб' : 'китоб'}
                </p>
              )}
              {category.info && (() => {
                const categoryInfo = category.info || ''
                const infoLines = categoryInfo
                  .split(/\r?\n/)
                  .filter((line) => line.trim().length > 0)
                const approximateCharsPerLine = 80
                const shouldShowToggle =
                  infoLines.length > 5 ||
                  categoryInfo.length > 5 * approximateCharsPerLine
                
                return (
                  <div className="category-info-wrapper">
                    <p className={`category-main-info ${!isCategoryInfoExpanded ? '' : 'expanded'}`}>
                      {categoryInfo}
                      {shouldShowToggle && (
                        <span className="category-toggle-wrapper">
                          {' '}
                          <button 
                            className="category-toggle-btn"
                            onClick={() => setIsCategoryInfoExpanded(!isCategoryInfoExpanded)}
                          >
                            {isCategoryInfoExpanded ? 'Камтар' : 'Бештар'}
                          </button>
                        </span>
                      )}
                    </p>
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Маълумоти муаллиф */}
      {authorParam && author && (
        <div className="author-info-section">
          <div className="author-info-content">
            <div className="author-image-wrapper">
              {author.image || author.imageUrl ? (
                <img 
                  src={author.image || author.imageUrl} 
                  alt={author.name || authorParam} 
                  className="author-main-image"
                />
              ) : (
                <div className="author-main-placeholder">
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                  </svg>
                </div>
              )}
            </div>
            <div className="author-details">
              <h2 className="author-main-name">{author.name || authorParam}</h2>
              {books.length > 0 && (
                <p className="author-books-count">
                  {books.length} {books.length === 1 ? 'китоб' : 'китоб'}
                </p>
              )}
              {(author.info || author.bio) && (() => {
                const authorInfo = author.info || author.bio || ''
                const infoLines = authorInfo
                  .split(/\r?\n/)
                  .filter((line) => line.trim().length > 0)
                const approximateCharsPerLine = 80
                const shouldShowToggle =
                  infoLines.length > 5 ||
                  authorInfo.length > 5 * approximateCharsPerLine
                
                return (
                  <div className="author-info-wrapper">
                    <p className={`author-main-info ${!isAuthorInfoExpanded ? '' : 'expanded'}`}>
                      {authorInfo}
                      {shouldShowToggle && (
                        <span className="author-toggle-wrapper">
                          {' '}
                          <button 
                            className="author-toggle-btn"
                            onClick={() => setIsAuthorInfoExpanded(!isAuthorInfoExpanded)}
                          >
                            {isAuthorInfoExpanded ? 'Камтар' : 'Бештар'}
                          </button>
                        </span>
                      )}
                    </p>
                  </div>
                )
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Title поён аз маълумоти муаллиф */}
      {authorParam && author && (
        <div className="books-page-header">
          <h1 className="books-page-title">
            Китобҳои {author.name || authorParam}
          </h1>
        </div>
      )}

      {/* Title барои дигар ҳолатҳо */}
      {!authorParam && !categoryParam && (
        <div className="books-page-header">
          <h1 className="books-page-title">
            {searchParams.get('format') === 'audio' 
              ? 'Аудио китобҳо' 
                : 'Ҳамаи китобҳо'}
          </h1>
        </div>
      )}

      <div className="books-section">
        {books.length === 0 && !loading && (
          <div className="empty-state">
            <p>Китоб ёфт нашуд</p>
          </div>
        )}
        {books.length > 0 && (
          <div className="books-list">
            {books.map((book) => (
              <Link key={book.id} to={`/book/${book.id}`} className="book-card-books">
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

const Books = () => (useIsMobile() ? <MobileBooks /> : <DesktopBooks />)

export default Books

