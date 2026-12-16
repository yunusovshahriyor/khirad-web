import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import '../styles/Search.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileSearch from './MobileSearch'
import { searchBooks, getAllBooks } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'

const DesktopSearch = () => {
  const [searchQuery, setSearchQuery] = useState('')
  const [categories, setCategories] = useState([])
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const categoriesData = await getAllCategories()
        setCategories(categoriesData)
      } catch (error) {
        console.error('Хатогии гирифтани категорияҳо:', error)
        // Маълумоти намунавӣ
        setCategories([
          { id: 1, name: 'Адабиёт', count: 3 },
          { id: 2, name: 'Равоншиносӣ', count: 2 },
          { id: 3, name: 'Китобҳои хориҷӣ', count: 33 },
          { id: 4, name: 'Роман', count: 1 },
        ])
      }
    }

    fetchCategories()
  }, [])

  useEffect(() => {
    const performSearch = async () => {
      if (searchQuery.trim() === '') {
        // Агар ҷустуҷӯ холӣ бошад, ҳамаи китобҳоро нишон диҳед
        try {
          const allBooks = await getAllBooks()
          setBooks(allBooks)
        } catch (error) {
          console.error('Хатогии гирифтани китобҳо:', error)
          setBooks([])
        }
        return
      }

      setLoading(true)
      try {
        const results = await searchBooks(searchQuery)
        setBooks(results)
      } catch (error) {
        console.error('Хатогии ҷустуҷӯ:', error)
        setBooks([])
      } finally {
        setLoading(false)
      }
    }

    // Debounce барои ҷустуҷӯ
    const timeoutId = setTimeout(performSearch, 300)
    return () => clearTimeout(timeoutId)
  }, [searchQuery])

  return (
    <div className="search-page">
      <div className="search-header">
        <h1>Ҷустуҷӯ</h1>
      </div>

      <div className="search-bar-container">
        <div className="search-bar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          <input
            type="text"
            placeholder="Ҷустуҷӯи китобҳо..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="categories-section">
        <h2 className="section-title">Категорияҳо</h2>
        <div className="categories-list">
          {categories.map((category) => (
            <div key={category.id} className="category-item">
              <div className="category-content">
                <h3>{category.name}</h3>
                <p>{category.count} Китоб</p>
              </div>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </div>
          ))}
        </div>
      </div>

      <div className="books-section">
        <h2 className="section-title">Китобҳо</h2>
        {loading && (
          <div style={{ padding: '1rem', textAlign: 'center' }}>
            <p>Дар ҳоли ҷустуҷӯ...</p>
          </div>
        )}
        {!loading && books.length === 0 && searchQuery && (
          <div style={{ padding: '1rem', textAlign: 'center' }}>
            <p>Китоб ёфт нашуд</p>
          </div>
        )}
        <div className="books-list">
          {books.map((book) => (
            <Link key={book.id} to={`/book/${book.id}`} className="book-card">
              <div className="book-cover">
                <img src={book.cover} alt={book.title} />
              </div>
              <div className="book-info">
                <h3 className="book-title">{book.title}</h3>
                <p className="book-author">Муаллиф: {book.author}</p>
                <p className="book-format">Намуди китоб: {book.format}</p>
                <p className="book-category">Дастабандӣ: {book.category}</p>
                {book.price && <p className="book-price">Нарх: {book.price} смн</p>}
              </div>
              <div className="book-favorite">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4a9eff" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                </svg>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

const Search = () => (useIsMobile() ? <MobileSearch /> : <DesktopSearch />)

export default Search


