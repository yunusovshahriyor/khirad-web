import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getUserById } from '../firebase/services/usersService'
import { logoutUser } from '../firebase/services/authService'
import '../styles/Profile.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileProfile from './MobileProfile'

const DesktopProfile = () => {
  const [user, setUser] = useState(null)
  const [userData, setUserData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loggingOut, setLoggingOut] = useState(false)
  const navigate = useNavigate()

  // Функсияи баромад аз аккаунт
  const handleLogout = async () => {
    if (window.confirm('Оё шумо мутмаин ҳастед, ки мехоҳед аз аккаунт баромада шавед?')) {
      try {
        setLoggingOut(true)
        await logoutUser()
        navigate('/login')
      } catch (error) {
        console.error('Хатогии баромад:', error)
        alert('Хатогӣ ҳангоми баромад. Лутфан боз кӯшиш кунед.')
      } finally {
        setLoggingOut(false)
      }
    }
  }

  // Тафтиш кардани воридшавии корбар
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser)
        try {
          // Гирифтани маълумоти корбар аз Firestore
          const data = await getUserById(currentUser.uid)
          setUserData(data)
        } catch (error) {
          console.error('Хатогии гирифтани маълумоти корбар:', error)
        }
      } else {
        // Агар корбар ворид нашуда бошад, ба саҳифаи воридшавӣ навигатсия кунед
        navigate('/login')
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [navigate])
  const MenuIcon = ({ type }) => {
    const icons = {
      crown: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5z"></path>
        </svg>
      ),
      books: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect>
          <line x1="9" y1="2" x2="9" y2="22"></line>
        </svg>
      ),
      bookmark: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
        </svg>
      ),
      history: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
      ),
      settings: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="3"></circle>
          <path d="M12 1v6m0 6v6M5.64 5.64l4.24 4.24m4.24 4.24l4.24 4.24M1 12h6m6 0h6M5.64 18.36l4.24-4.24m4.24-4.24l4.24-4.24"></path>
        </svg>
      ),
      register: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
          <line x1="16" y1="11" x2="22" y2="11"></line>
          <line x1="19" y1="8" x2="19" y2="14"></line>
        </svg>
      ),
      comment: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
      ),
      share: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="18" cy="5" r="3"></circle>
          <circle cx="6" cy="12" r="3"></circle>
          <circle cx="18" cy="19" r="3"></circle>
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
        </svg>
      ),
      info: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="16" x2="12" y2="12"></line>
          <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
      ),
      logout: (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
          <polyline points="16 17 21 12 16 7"></polyline>
          <line x1="21" y1="12" x2="9" y2="12"></line>
        </svg>
      ),
    }
    return icons[type] || null
  }

  const menuItems = [
    { id: 1, title: 'Китобҳои ман', icon: 'books', to: '/my-books' },
    { id: 2, title: 'Хатчӯб', icon: 'bookmark', to: '/bookmarks' },
    { id: 3, title: 'Таърихчаи хондан', icon: 'history' },
    { id: 8, title: userData?.hasActiveSubscription ? 'Обуна · фаъол' : 'Обуна', icon: 'crown', href: '/subscription' },
    { id: 4, title: 'Танзимот', icon: 'settings' },
    { id: 5, title: 'Навиштани шарҳ', icon: 'comment' },
    { id: 6, title: 'Фиристодан', icon: 'share' },
    { id: 7, title: 'Дар бораи барнома', icon: 'info' },
  ]

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-header">
          <h1>Профил</h1>
        </div>
        <div className="loading-state">
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#48877A"
            strokeWidth="2"
            style={{ animation: 'spin 1s linear infinite' }}
          >
            <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="32">
              <animate attributeName="stroke-dasharray" dur="2s" values="0 32;16 16;0 32;0 32" repeatCount="indefinite" />
              <animate attributeName="stroke-dashoffset" dur="2s" values="0;-16;-32;-32" repeatCount="indefinite" />
            </circle>
          </svg>
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  // Агар корбар ворид нашуда бошад, саҳифаи Profile намоиш дода намешавад
  // (ба саҳифаи воридшавӣ навигатсия карда мешавад)
  if (!user || !userData) {
    return null
  }

  // Гузаронидани номи корбар ё email
  const displayName = userData.nameUser || userData.name || user.email || 'Корбар'
  const displayEmail = userData.emailUser || userData.email || user.email || ''
  
  // Статистикаҳо
  const stats = [
    { 
      label: 'Китобҳои хондашуда', 
      value: userData.totalBooksRead || 0,
      icon: 'books',
      color: '#48877A'
    },
    { 
      label: 'Вақти хондан', 
      value: `${userData.totalReadingTime || 0} соат`,
      icon: 'history',
      color: '#3B82F6'
    },
    { 
      label: 'Китобҳои дӯстдошта', 
      value: userData.favoriteBooks?.length || 0,
      icon: 'bookmark',
      color: '#EF4444'
    },
    { 
      label: 'Китобҳои харидашуда', 
      value: userData.purchasedBooks?.length || 0,
      icon: 'books',
      color: '#F59E0B'
    },
  ]

  return (
    <div className="profile-page">
      {/* Header */}
      <div className="profile-header">
        <h1>Профил</h1>
      </div>

      {/* Profile Card */}
      <div className="profile-card">
        <div className="profile-cover">
          <div className="profile-cover-gradient"></div>
        </div>
        
        <div className="profile-content">
          <div className="profile-avatar-wrapper">
            <div className="profile-avatar">
              {userData.imageUser || userData.avatar ? (
                <img 
                  src={userData.imageUser || userData.avatar} 
                  alt={displayName}
                  className="avatar-image"
                />
              ) : (
                <div className="avatar-placeholder">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="avatar-badge">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
              </div>
            </div>
          </div>

          <div className="profile-info">
            <h2 className="profile-name">{displayName}</h2>
            <p className="profile-email">{displayEmail}</p>
            
            {userData.registrationMethod && (
              <div className="profile-badge">
                <span className="badge-icon">
                  {userData.registrationMethod === 'email' ? '✉️' : 
                   userData.registrationMethod === 'google' ? '🔵' :
                   userData.registrationMethod === 'telegram' ? '✈️' : '📱'}
                </span>
                <span className="badge-text">
                  {userData.registrationMethod === 'email' ? 'Email' : 
                   userData.registrationMethod === 'google' ? 'Google' :
                   userData.registrationMethod === 'telegram' ? 'Telegram' : userData.registrationMethod}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div key={index} className="stat-card" style={{ '--stat-color': stat.color }}>
            <div className="stat-icon-wrapper">
              <MenuIcon type={stat.icon} />
            </div>
            <div className="stat-content">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Menu Section */}
      <div className="menu-section">
        <div className="menu-group">
          <h3 className="menu-group-title">Асосӣ</h3>
          {menuItems.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="menu-item"
              onClick={item.to ? () => navigate(item.to) : undefined}
              style={item.to ? { cursor: 'pointer' } : undefined}
            >
              <div className="menu-item-content">
                <div className="menu-icon-wrapper">
                  <MenuIcon type={item.icon} />
                </div>
                <span className="menu-title">{item.title}</span>
              </div>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="menu-arrow">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </div>
          ))}
        </div>

        <div className="menu-group">
          <h3 className="menu-group-title">Дигар</h3>
          {menuItems.slice(3).map((item) => {
            const content = (
              <>
                <div className="menu-item-content">
                  <div className="menu-icon-wrapper">
                    <MenuIcon type={item.icon} />
                  </div>
                  <span className="menu-title">{item.title}</span>
                </div>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="menu-arrow">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </>
            )

            return item.href ? (
              <Link key={item.id} to={item.href} className="menu-item">
                {content}
              </Link>
            ) : (
              <div key={item.id} className="menu-item">
                {content}
              </div>
            )
          })}
          
          {/* Тугмаи баромад аз аккаунт */}
          <button 
            onClick={handleLogout} 
            disabled={loggingOut}
            className="menu-item logout-button"
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              padding: 0,
              cursor: loggingOut ? 'not-allowed' : 'pointer',
              opacity: loggingOut ? 0.6 : 1,
              textAlign: 'left'
            }}
          >
            <div className="menu-item-content">
              <div className="menu-icon-wrapper" style={{ color: '#EF4444' }}>
                <MenuIcon type="logout" />
              </div>
              <span className="menu-title" style={{ color: '#EF4444' }}>
                {loggingOut ? 'Дар ҳоли баромад...' : 'Баромад аз аккаунт'}
              </span>
            </div>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="menu-arrow" style={{ color: '#EF4444' }}>
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

const Profile = () => (useIsMobile() ? <MobileProfile /> : <DesktopProfile />)

export default Profile

