import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getAllBooks, getBookById } from '../firebase/services/booksService'
import { getAllCategories } from '../firebase/services/categoriesService'
import { getAllAuthors } from '../firebase/services/authorsService'
import { getUserById } from '../firebase/services/usersService'
import { getAllStories } from '../firebase/services/storiesService'
import StoriesViewer from './StoriesViewer'
import useIsMobile from '../hooks/useIsMobile'
import useUnreadNotifications from '../hooks/useUnreadNotifications'
import logoImage from '../assats/logo.png'
import '@fontsource-variable/literata/index.css'
import '../styles/Header.css'

// Менюи болоии компютер (дар телефон намоиш дода намешавад)
const NAV_LINKS = [
  { to: '/', label: 'Асосӣ', match: (p, q) => p === '/' },
  { to: '/books', label: 'Китобҳо', match: (p, q) => (p === '/books' && q.get('format') !== 'audio') || p.startsWith('/book/') },
  { to: '/books?format=audio', label: 'Аудиокитобҳо', match: (p, q) => p === '/books' && q.get('format') === 'audio' },
  { to: '/categories', label: 'Дастаҳо', match: (p) => p === '/categories' },
  { to: '/authors', label: 'Муаллифон', match: (p) => p === '/authors' }
]
const MENU_ICONS = {
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z" />,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
  books: <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /></>,
  star: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" />
}
const MIcon = ({ name }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{MENU_ICONS[name]}</svg>
)

const Header = () => {
  const [user, setUser] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [allBooks, setAllBooks] = useState([])
  const [allCategories, setAllCategories] = useState([])
  const [allAuthors, setAllAuthors] = useState([])
  const [allStories, setAllStories] = useState([])
  const [userFavoriteBooks, setUserFavoriteBooks] = useState([])
  const [userBookmarkedBooks, setUserBookmarkedBooks] = useState([])
  const [loading, setLoading] = useState(false)
  const [selectedStoryIndex, setSelectedStoryIndex] = useState(null)
  const [viewedStories, setViewedStories] = useState(new Set())
  const [isSearchingCategories, setIsSearchingCategories] = useState(false)
  const [isSearchingAuthors, setIsSearchingAuthors] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isBookDetailPage = location.pathname.startsWith('/book/')
  const isBookReadPage = location.pathname.includes('/read')
  const searchRef = useRef(null)
  const isMobile = useIsMobile()
  const unread = useUnreadNotifications()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  useEffect(() => { setMenuOpen(false) }, [location.pathname, location.search])
  useEffect(() => {
    if (!menuOpen) return
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [menuOpen])

  // Муайян кардани placeholder-и ҷустуҷӯ
  const getSearchPlaceholder = () => {
    const formatParam = searchParams.get('format')
    const categoryParam = searchParams.get('category')
    const authorParam = searchParams.get('author')
    
    if (location.pathname === '/favorites') {
      return 'Ҷустуҷӯи китобҳои писанддида...'
    }
    if (location.pathname === '/bookmarks') {
      return 'Ҷустуҷӯи китобҳои нигоҳдошта...'
    }
    if (location.pathname === '/categories') {
      return 'Ҷустуҷӯи категорияҳо...'
    }
    if (location.pathname === '/authors') {
      return 'Ҷустуҷӯи муаллифон...'
    }
    if (formatParam === 'audio') {
      return 'Ҷустуҷӯи аудио китобҳо...'
    }
    if (categoryParam) {
      return `Ҷустуҷӯи китобҳои ${categoryParam}...`
    }
    if (authorParam) {
      return `Ҷустуҷӯи китобҳои ${authorParam}...`
    }
    if (location.pathname === '/books') {
      return 'Ҷустуҷӯи китобҳо...'
    }
    return isMobile ? 'Ҷустуҷӯ...' : 'Китоб, муаллиф ё мавзӯъ…'
  }

  // Функсия барои ҳисоб кардани шумораи китобҳо дар категория
  const getBooksCountForCategory = (categoryName) => {
    if (!categoryName || !allBooks || allBooks.length === 0) return 0
    return allBooks.filter(book => {
      const bookCategory = book.category || book.categoryName || ''
      return bookCategory === categoryName || bookCategory.trim() === categoryName.trim()
    }).length
  }

  // Функсия барои филтр кардани китобҳо
  const getFilteredBooks = (books) => {
    const formatParam = searchParams.get('format')
    const categoryParam = searchParams.get('category')
    const authorParam = searchParams.get('author')
    
    let filtered = books

    // Филтр барои формат
    if (formatParam === 'audio') {
      filtered = filtered.filter(book => {
        const bookFormat = book.format || ''
        return bookFormat.includes('Аудио') || bookFormat === 'PDF ва Аудио'
      })
    }

    // Филтр барои категория
    if (categoryParam) {
      filtered = filtered.filter(book => {
        const bookCategory = book.category || book.categoryName || ''
        return bookCategory === categoryParam || bookCategory.trim() === categoryParam.trim()
      })
    }

    // Филтр барои муаллиф
    if (authorParam) {
      filtered = filtered.filter(book => {
        const bookAuthor = book.author || ''
        return bookAuthor === authorParam || bookAuthor.trim() === authorParam.trim()
      })
    }

    // Филтр барои писанддидаҳо
    if (location.pathname === '/favorites') {
      // Ин ҳангоми воридшавии корбар кор мекунад, аммо мо дар ин ҷо ҳамаи китобҳоро нишон медиҳем
      // ва дар саҳифаи Favorites онҳо аз база гирифта мешаванд
      return filtered
    }

    // Филтр барои нигоҳдоштаҳо
    if (location.pathname === '/bookmarks') {
      // Ин ҳангоми воридшавии корбар кор мекунад, аммо мо дар ин ҷо ҳамаи китобҳоро нишон медиҳем
      // ва дар саҳифаи Bookmarks онҳо аз база гирифта мешаванд
      return filtered
    }

    return filtered
  }

  // Тафтиш кардани воридшавии корбар ва гирифтани китобҳои писанддида/нигоҳдошта
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser)
      
      if (currentUser) {
        try {
          const userData = await getUserById(currentUser.uid)
          const favoriteBookIds = userData.favoriteBooks || []
          const bookmarkedBookIds = userData.bookmarks || []
          
          // Гирифтани маълумоти китобҳои писанддида
          if (favoriteBookIds.length > 0) {
            const favoriteBooksPromises = favoriteBookIds.map(bookId => 
              getBookById(bookId).catch(() => null)
            )
            const favoriteBooks = (await Promise.all(favoriteBooksPromises)).filter(book => book !== null)
            setUserFavoriteBooks(favoriteBooks)
          } else {
            setUserFavoriteBooks([])
          }
          
          // Гирифтани маълумоти китобҳои нигоҳдошта
          if (bookmarkedBookIds.length > 0) {
            const bookmarkedBooksPromises = bookmarkedBookIds.map(bookId => 
              getBookById(bookId).catch(() => null)
            )
            const bookmarkedBooks = (await Promise.all(bookmarkedBooksPromises)).filter(book => book !== null)
            setUserBookmarkedBooks(bookmarkedBooks)
          } else {
            setUserBookmarkedBooks([])
          }
        } catch (error) {
          console.error('Хатогии гирифтани китобҳои корбар:', error)
          setUserFavoriteBooks([])
          setUserBookmarkedBooks([])
        }
      } else {
        setUserFavoriteBooks([])
        setUserBookmarkedBooks([])
      }
    })

    return () => unsubscribe()
  }, [])

  // Гирифтани ҳамаи китобҳо, категорияҳо, муаллифон ва сторисҳо барои client-side filtering
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [books, categories, authors, stories] = await Promise.all([
          getAllBooks().catch(() => []),
          getAllCategories().catch(() => []),
          getAllAuthors().catch(() => []),
          getAllStories().catch(() => [])
        ])
        setAllBooks(books || [])
        setAllCategories(categories || [])
        setAllAuthors(authors || [])
        setAllStories(stories || [])
      } catch (error) {
        console.error('Хатогии гирифтани маълумот:', error)
        setAllBooks([])
        setAllCategories([])
        setAllAuthors([])
        setAllStories([])
      }
    }
    fetchData()
  }, [])

  // Муайян кардани намуди ҷустуҷӯ (категория, муаллиф ё китоб)
  useEffect(() => {
    setIsSearchingCategories(location.pathname === '/categories')
    setIsSearchingAuthors(location.pathname === '/authors')
  }, [location.pathname])

  // Ҷустуҷӯи китобҳо ё категорияҳо
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setSearchResults([])
      return
    }

    setLoading(true)
    const timeoutId = setTimeout(() => {
      const query = searchQuery.toLowerCase().trim()
      
      // Ҷустуҷӯ дар категорияҳо
      if (isSearchingCategories) {
        const filtered = allCategories.filter(category => {
          const categoryName = (category.name || category.categoryName || '').toLowerCase()
          return categoryName.includes(query)
        }).slice(0, 5) // Маҳдуд кардани натиҷаҳо то 5 категория
        
        setSearchResults(filtered)
        setLoading(false)
        return
      }
      
      // Ҷустуҷӯ дар муаллифон
      if (isSearchingAuthors) {
        const filtered = allAuthors.filter(author => {
          const authorName = (author.name || '').toLowerCase()
          return authorName.includes(query)
        }).slice(0, 5) // Маҳдуд кардани натиҷаҳо то 5 муаллиф
        
        setSearchResults(filtered)
        setLoading(false)
        return
      }
      
      // Муайян кардани китобҳо барои ҷустуҷӯ
      let booksToSearch = allBooks
      
      // Агар дар саҳифаи Писанддидаҳо бошад, танҳо китобҳои писанддидаро истифода барем
      if (location.pathname === '/favorites') {
        booksToSearch = userFavoriteBooks
      }
      
      // Агар дар саҳифаи Нигоҳдоштаҳо бошад, танҳо китобҳои нигоҳдоштаро истифода барем
      if (location.pathname === '/bookmarks') {
        booksToSearch = userBookmarkedBooks
      }
      
      // Филтр кардани китобҳо бо шароити саҳифа
      const filteredBooks = getFilteredBooks(booksToSearch)
      
      // Ҷустуҷӯ дар китобҳои филтршуда
      const filtered = filteredBooks.filter(book => {
        const title = (book.title || '').toLowerCase()
        const author = (book.author || '').toLowerCase()
        return title.includes(query) || author.includes(query)
      }).slice(0, 5) // Маҳдуд кардани натиҷаҳо то 5 китоб
      
      setSearchResults(filtered)
      setLoading(false)
    }, 300)

    return () => clearTimeout(timeoutId)
  }, [searchQuery, allBooks, allCategories, allAuthors, location.pathname, searchParams, isSearchingCategories, isSearchingAuthors, userFavoriteBooks, userBookmarkedBooks])

  // Пӯшидани dropdown ҳангоми клик кардани берун
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchFocused(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Функсияи клик кардани тугмаи профил
  const handleProfileClick = () => {
    if (user) {
      // Агар корбар ворид шуда бошад, ба профил навигатсия кунед
      navigate('/profile')
    } else {
      // Агар корбар ворид нашуда бошад, ба саҳифаи воридшавӣ навигатсия кунед
      navigate('/login')
    }
  }

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value)
    setIsSearchFocused(true)
  }

  const handleSearchFocus = () => {
    setIsSearchFocused(true)
  }

  const handleResultClick = () => {
    setSearchQuery('')
    setSearchResults([])
    setIsSearchFocused(false)
  }

  const handleStoryClick = (story, index) => {
    setSelectedStoryIndex(index)
  }

  const handleCloseStoriesViewer = () => {
    setSelectedStoryIndex(null)
  }

  const handleStoryViewed = (storyId) => {
    setViewedStories(prev => new Set([...prev, storyId]))
    // Навсозии маълумот дар база (опционально)
  }

  return (
    <header className={`header ${isBookDetailPage ? 'sidebar-collapsed' : ''} ${!isMobile ? 'header-top' : ''}`}>
      {!isMobile && (
        <>
          <Link to="/" className="tn-logo" aria-label="Хирад — саҳифаи асосӣ">
            <img src={logoImage} alt="" />
            <span>Хирад</span>
          </Link>
          <nav className="tn-links" aria-label="Менюи асосӣ">
            {NAV_LINKS.map((l) => (
              <Link key={l.to} to={l.to} className={l.match(location.pathname, searchParams) ? 'on' : ''}>{l.label}</Link>
            ))}
          </nav>
        </>
      )}
      <div className="header-left-section">
      <div className="header-search-wrapper" ref={searchRef}>
        <div className="header-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          <input 
            type="text" 
            placeholder={getSearchPlaceholder()} 
            className="search-input" 
            value={searchQuery}
            onChange={handleSearchChange}
            onFocus={handleSearchFocus}
          />
        </div>
        
        {isSearchFocused && searchQuery.trim() !== '' && (
          <div className="search-dropdown">
            {loading ? (
              <div className="search-dropdown-item">
                <p>Дар ҳоли ҷустуҷӯ...</p>
              </div>
            ) : searchResults.length > 0 ? (
              isSearchingCategories ? (
                // Намоиши категорияҳо
                searchResults.map((category) => {
                  const categoryName = category.name || category.categoryName || ''
                  return (
                    <Link
                      key={category.id || categoryName}
                      to={`/books?category=${encodeURIComponent(categoryName)}`}
                      className="search-dropdown-item"
                      onClick={handleResultClick}
                    >
                      <div className="search-result-cover">
                        <div className="search-result-placeholder">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                          </svg>
                        </div>
                      </div>
                      <div className="search-result-info">
                        <h4 className="search-result-title">{categoryName || 'Номи категория'}</h4>
                        <p className="search-result-author">
                          {getBooksCountForCategory(categoryName)} {getBooksCountForCategory(categoryName) === 1 ? 'китоб' : 'китоб'}
                        </p>
                      </div>
                    </Link>
                  )
                })
              ) : isSearchingAuthors ? (
                // Намоиши муаллифон
                searchResults.map((author) => {
                  const authorName = author.name || ''
                  const authorImage = author.image || author.imageUrl || ''
                  const booksCount = allBooks.filter(book => {
                    const bookAuthor = book.author || ''
                    return bookAuthor === authorName || bookAuthor.trim() === authorName.trim()
                  }).length
                  
                  return (
                    <Link
                      key={author.id || authorName}
                      to={`/books?author=${encodeURIComponent(authorName)}`}
                      className="search-dropdown-item"
                      onClick={handleResultClick}
                    >
                      <div className="search-result-cover">
                        {authorImage ? (
                          <img src={authorImage} alt={authorName} />
                        ) : (
                          <div className="search-result-placeholder">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                              <circle cx="9" cy="7" r="4"></circle>
                              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="search-result-info">
                        <h4 className="search-result-title">{authorName || 'Номи муаллиф'}</h4>
                        <p className="search-result-author">
                          {booksCount} {booksCount === 1 ? 'китоб' : 'китоб'}
                        </p>
                      </div>
                    </Link>
                  )
                })
              ) : (
                // Намоиши китобҳо
                searchResults.map((book) => (
                  <Link
                    key={book.id}
                    to={`/book/${book.id}`}
                    className="search-dropdown-item"
                    onClick={handleResultClick}
                  >
                    <div className="search-result-cover">
                      {book.cover && book.cover !== '/api/placeholder/120/180' ? (
                        <img src={book.cover} alt={book.title} />
                      ) : (
                        <div className="search-result-placeholder">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="search-result-info">
                      <h4 className="search-result-title">{book.title || 'Номи китоб'}</h4>
                      <div className="search-result-details">
                        <p className="search-result-author">{book.author || 'Муаллиф'}</p>
                        <p className="search-result-format">{book.format}</p>
                      </div>
                    </div>
                  </Link>
                ))
              )
            ) : (
              <div className="search-dropdown-item">
                <p>
                  {isSearchingCategories 
                    ? 'Категория ёфт нашуд' 
                    : isSearchingAuthors 
                      ? 'Муаллиф ёфт нашуд' 
                      : 'Китоб ёфт нашуд'}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Stories Section (дар компютер дар саҳифаи асосӣ нишон дода мешавад) */}
      {isMobile && !isBookReadPage && allStories.length > 0 && (
        <div className="header-stories">
          <div className="stories-container">
              {allStories.map((story, index) => (
              <div 
                key={story.id} 
                className={`story-item ${viewedStories.has(story.id) ? 'viewed' : ''}`} 
                onClick={() => handleStoryClick(story, index)}
              >
                <div className="story-avatar">
                  <div className="story-avatar-inner">
                    {story.image ? (
                      <img src={story.image} alt={story.title || 'Сторис'} />
                    ) : (
                      <div className="story-avatar-placeholder">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"></circle>
                          <path d="M12 8v8M8 12h8"></path>
                        </svg>
                      </div>
                    )}
                  </div>
                  {story.isViewed !== true && <div className="story-indicator"></div>}
                </div>
                <span className="story-title">{story.title || 'Сторис'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>

      <div className="header-actions">
        {/* Тугмаи мавзӯи торик ҳанӯз кор намекард — пинҳон шуд */}
        {isMobile ? (
          <button
            className="profile-button"
            onClick={handleProfileClick}
            title={user ? 'Профил' : 'Воридшавӣ'}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
          </button>
        ) : (
          <>
            <Link to="/favorites" className={`tn-icon ${location.pathname === '/favorites' ? 'on' : ''}`} title="Писандидаҳо" aria-label="Писандидаҳо"><MIcon name="heart" /></Link>
            <Link to="/notifications" className={`tn-icon ${location.pathname === '/notifications' ? 'on' : ''}`} title="Огоҳиномаҳо" aria-label={unread > 0 ? `Огоҳиномаҳо: ${unread} нав` : 'Огоҳиномаҳо'}>
              <MIcon name="bell" />
              {unread > 0 && <span className="tn-badge">{unread > 9 ? '9+' : unread}</span>}
            </Link>
            <div className="tn-menu" ref={menuRef}>
              <button type="button" className={`tn-icon ${menuOpen ? 'on' : ''}`} onClick={() => setMenuOpen((v) => !v)} aria-haspopup="menu" aria-expanded={menuOpen} title={user ? 'Ҳисоби ман' : 'Воридшавӣ'}>
                {user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <MIcon name="user" />}
              </button>
              {menuOpen && (
                <div className="tn-drop" role="menu">
                  {user ? (
                    <Link to="/profile" className="tn-drop-head">
                      <b>{user.displayName || 'Ҳисоби ман'}</b>
                      <small>Профил ва танзимот</small>
                    </Link>
                  ) : (
                    <Link to="/login" className="tn-drop-head">
                      <b>Воридшавӣ</b>
                      <small>Барои харид ва ҳамоҳангсозӣ</small>
                    </Link>
                  )}
                  <Link to="/my-books" role="menuitem"><MIcon name="books" /> Китобҳои ман</Link>
                  <Link to="/favorites" role="menuitem"><MIcon name="heart" /> Писандидаҳо</Link>
                  <Link to="/bookmarks" role="menuitem"><MIcon name="bookmark" /> Нигоҳдоштаҳо</Link>
                  <Link to="/subscription" role="menuitem"><MIcon name="star" /> Обуна</Link>
                  <Link to="/contact" role="menuitem"><MIcon name="mail" /> Тамос</Link>
                </div>
              )}
            </div>
            <Link to="/subscription" className="tn-sub">Обуна</Link>
          </>
        )}
      </div>

      {/* Stories Viewer Modal */}
      {selectedStoryIndex !== null && allStories.length > 0 && (
        <StoriesViewer
          stories={allStories}
          currentStoryIndex={selectedStoryIndex}
          onClose={handleCloseStoriesViewer}
          onStoryViewed={handleStoryViewed}
          onStoryChange={setSelectedStoryIndex}
        />
      )}
    </header>
  )
}

export default Header
