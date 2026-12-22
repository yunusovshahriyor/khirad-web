import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import '../styles/Categories.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileCategories from './MobileCategories'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllBooks } from '../firebase/services/booksService'

const DesktopCategories = () => {
  const [categories, setCategories] = useState([])
  const [booksCountMap, setBooksCountMap] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        
        // Гирифтани категорияҳо ва китобҳо
        const [categoriesData, booksData] = await Promise.all([
          getAllCategories().catch(() => []),
          getAllBooks().catch(() => [])
        ])
        
        // Номҳо аз база ва аз худи китобҳо (мисли версияи мобилӣ); танҳо дастаҳое, ки китоб доранд
        const books = booksData || []
        const catsOf = (book) => {
          const raw = book.category ?? book.categoryName ?? ''
          return (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map((c) => String(c).trim())
        }
        const countMap = {}
        books.forEach((book) => catsOf(book).forEach((c) => { countMap[c] = (countMap[c] || 0) + 1 }))
        const order = (categoriesData || []).map((c) => String(c.name || c.categoryName || '').trim()).filter(Boolean)
        const names = [...new Set([...order, ...Object.keys(countMap).sort((x, y) => countMap[y] - countMap[x])])]
        setCategories(names.filter((n) => countMap[n] > 0).map((name) => ({ id: name, name })))

        setBooksCountMap(countMap)
      } catch (error) {
        console.error('Хатогии гирифтани маълумот:', error)
        setCategories([])
        setBooksCountMap({})
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="categories-page">
        <div className="loading-state">
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="categories-page">
      <div className="categories-page-header">
        <h1 className="categories-page-title">Дастабандӣ</h1>
        <p className="categories-page-description">
          Ҳамаи категорияҳои дар китобхона мавҷуд буда.
        </p>
      </div>

      <div className="categories-section">
        {categories.length === 0 && !loading && (
          <div className="empty-state">
            <p>Категория ёфт нашуд</p>
          </div>
        )}
        {categories.length > 0 && (
          <div className="categories-grid">
            {categories.map((category) => {
              const categoryName = category.name || category.categoryName || ''
              const booksCount = booksCountMap[categoryName] || 0
              
              return (
                <Link
                  key={category.id || categoryName}
                  to={`/books?category=${encodeURIComponent(categoryName)}`}
                  className="category-card"
                >
                  <div className="category-icon">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                    </svg>
                  </div>
                  <div className="category-info">
                    <h3 className="category-name">{categoryName}</h3>
                    <p className="category-count">
                      {booksCount} {booksCount === 1 ? 'китоб' : 'китоб'}
                    </p>
                  </div>
                  <div className="category-arrow">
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

const Categories = () => (useIsMobile() ? <MobileCategories /> : <DesktopCategories />)

export default Categories

