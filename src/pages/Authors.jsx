import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import '../styles/Authors.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileAuthors from './MobileAuthors'
import { getAllAuthors } from '../firebase/services/authorsService'
import { getAllBooks } from '../firebase/services/booksService'

const DesktopAuthors = () => {
  const [authors, setAuthors] = useState([])
  const [booksCountMap, setBooksCountMap] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        
        // Гирифтани муаллифон ва китобҳо
        const [authorsData, booksData] = await Promise.all([
          getAllAuthors().catch(() => []),
          getAllBooks().catch(() => [])
        ])
        
        setAuthors(authorsData || [])
        
        // Ҳисоб кардани шумораи китобҳо барои ҳар як муаллиф
        const countMap = {}
        if (authorsData && booksData) {
          authorsData.forEach(author => {
            const authorName = author.name || ''
            if (authorName) {
              const count = booksData.filter(book => {
                const bookAuthor = book.author || ''
                return bookAuthor === authorName || bookAuthor.trim() === authorName.trim()
              }).length
              countMap[authorName] = count
            }
          })
        }
        
        setBooksCountMap(countMap)
      } catch (error) {
        console.error('Хатогии гирифтани маълумот:', error)
        setAuthors([])
        setBooksCountMap({})
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="authors-page">
        <div className="loading-state">
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="authors-page">
      <div className="authors-page-header">
        <h1 className="authors-page-title">Муаллифон</h1>
        <p className="authors-page-description">
          Ҳамаи муаллифони дар китобхона мавҷуд буда.
        </p>
      </div>

      <div className="authors-section">
        {authors.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </div>
            <p>Муаллиф ёфт нашуд</p>
          </div>
        )}
        {authors.length > 0 && (
          <div className="authors-grid">
            {authors.map((author) => {
              const authorName = author.name || ''
              const booksCount = booksCountMap[authorName] || 0
              const authorImage = author.image || author.imageUrl || ''
              const authorInfo = author.info || author.bio || ''
              
              return (
                <Link
                  key={author.id || authorName}
                  to={`/books?author=${encodeURIComponent(authorName)}`}
                  className="author-card"
                >
                  <div className="author-image-container">
                    {authorImage ? (
                      <img src={authorImage} alt={authorName} className="author-image" />
                    ) : (
                      <div className="author-placeholder">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                          <circle cx="9" cy="7" r="4"></circle>
                          <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                          <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="author-info">
                    <h3 className="author-name">{authorName}</h3>
                    {authorInfo && (
                      <p className="author-bio">
                        {authorInfo.length > 100 ? `${authorInfo.substring(0, 100)}...` : authorInfo}
                      </p>
                    )}
                    <p className="author-count">
                      {booksCount} {booksCount === 1 ? 'китоб' : 'китоб'}
                    </p>
                  </div>
                  <div className="author-arrow">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

const Authors = () => (useIsMobile() ? <MobileAuthors /> : <DesktopAuthors />)

export default Authors

