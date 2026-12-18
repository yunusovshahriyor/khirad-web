import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import '../styles/Sidebar.css'
import logoImage from '../assats/logo.png'

const Sidebar = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isBookDetailPage = location.pathname.startsWith('/book/')

  const isActive = (path) => {
    if (path === '/books') {
      // Active танҳо барои /books (бе category, author, format параметрҳо)
      const formatParam = searchParams.get('format')
      const categoryParam = searchParams.get('category')
      const authorParam = searchParams.get('author')
      return location.pathname === '/books' && !formatParam && !categoryParam && !authorParam
    }
    if (path === '/categories') {
      // Active барои /categories ё /books?category=...
      const categoryParam = searchParams.get('category')
      return location.pathname === '/categories' || (location.pathname === '/books' && categoryParam)
    }
    if (path === '/authors') {
      // Active барои /authors ё /books?author=...
      const authorParam = searchParams.get('author')
      return location.pathname === '/authors' || (location.pathname === '/books' && authorParam)
    }
    return location.pathname === path
  }

  const menuItems = [
    { path: '/', label: 'Home', iconPath: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10' },
    { path: '/students', label: 'Students', iconPath: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' },
    { path: '/teachers', label: 'Teachers', iconPath: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
    { path: '/courses', label: 'Courses', iconPath: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z' },
    { path: '/live-class', label: 'Live Class', iconPath: 'M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14M5 18h8a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z' },
    { path: '/attendance', label: 'Attendance', iconPath: 'M9 12l2 2 4-4 M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z' },
    { path: '/payments', label: 'Payments', iconPath: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
    { path: '/', label: 'Library', iconPath: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z' },
    { path: '/reports', label: 'Reports', iconPath: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8' },
  ]

  return (
    <aside className={`sidebar ${isBookDetailPage ? 'collapsed' : ''}`}>
      <div className="sidebar-logo">
        <div className="logo-icon">
          <img src={logoImage} alt="ХИРАД" className="logo-image" />
        </div>
        {!isBookDetailPage && <span className="logo-text">ХИРАД</span>}
      </div>

      <nav className="sidebar-nav">
        <Link
          to="/"
          className={`sidebar-item ${isActive('/') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
            <polyline points="9 22 9 12 15 12 15 22"></polyline>
          </svg>
          {!isBookDetailPage && <span>Асосӣ</span>}
        </Link>
        <Link 
          to="/books" 
          className={`sidebar-item ${isActive('/books') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
          </svg>
          {!isBookDetailPage && <span>Ҳамаи китобҳо</span>}
        </Link>
        <Link 
          to="/books?format=audio" 
          className={`sidebar-item ${location.pathname === '/books' && searchParams.get('format') === 'audio' ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6"></path>
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path>
          </svg>
          {!isBookDetailPage && <span>Аудио китобҳо</span>}
        </Link>
        <Link 
          to="/categories" 
          className={`sidebar-item ${isActive('/categories') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
          </svg>
          {!isBookDetailPage && <span>Дастабандӣ</span>}
        </Link>
        <Link 
          to="/favorites" 
          className={`sidebar-item ${isActive('/favorites') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
          {!isBookDetailPage && <span>Писанддидаҳо</span>}
        </Link>
        <Link 
          to="/bookmarks" 
          className={`sidebar-item ${isActive('/bookmarks') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
          </svg>
          {!isBookDetailPage && <span>Нигоҳдоштаҳо</span>}
        </Link>
        <Link 
          to="/authors" 
          className={`sidebar-item ${isActive('/authors') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
          {!isBookDetailPage && <span>Муаллифон</span>}
        </Link>
        <Link 
          to="/contact" 
          className={`sidebar-item ${isActive('/contact') ? 'active' : ''}`}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          {!isBookDetailPage && <span>Тамос</span>}
        </Link>
      </nav>

      {!isBookDetailPage && (
        <div className="sidebar-upgrade">
          <p style={{ textAlign: 'center' }}>Барои дастраси ба ҳамаи китобҳо обуна шавед!</p>
          <button className="upgrade-button" onClick={() => navigate('/subscription')}>Обуна шудан →</button>
        </div>
      )}
    </aside>
  )
}

export default Sidebar
