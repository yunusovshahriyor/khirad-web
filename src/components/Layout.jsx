import { useCallback, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import Navigation from './Navigation'
import InstallPrompt from './InstallPrompt'
import PullToRefresh from './PullToRefresh'
import useIsMobile from '../hooks/useIsMobile'
import '../styles/Layout.css'

const Layout = ({ children }) => {
  const location = useLocation()
  const isBookDetailPage = location.pathname.startsWith('/book/')
  const isBookReadPage = location.pathname.includes('/read')
  const isMobile = useIsMobile()
  // Саҳифаи асосӣ ва саҳифаи китоб дар мобил сарлавҳаи худашро доранд
  const isAppHome = isMobile && (location.pathname === '/' || location.pathname === '/my-books' || location.pathname === '/search' || location.pathname === '/favorites' || location.pathname === '/profile' || (isBookDetailPage && !isBookReadPage))

  // Навсозӣ: мундариҷаи саҳифа аз нав сохта мешавад ва маълумотро аз нав мегирад
  const [refreshKey, setRefreshKey] = useState(0)
  const handleRefresh = useCallback(async () => {
    setRefreshKey((k) => k + 1)
    await new Promise((r) => setTimeout(r, 600))
  }, [])

  return (
    <div className="layout">
      {isMobile && !isBookReadPage && <PullToRefresh onRefresh={handleRefresh} />}
      {!isBookReadPage && <Sidebar />}
      <div className={`layout-main ${isBookDetailPage ? 'sidebar-collapsed' : ''} ${isBookReadPage ? 'full-width' : ''} ${isAppHome ? 'app-home' : ''}`}>
        {!isBookReadPage && !isAppHome && <Header />}
        <div className="layout-content" key={refreshKey}>
          {children}
        </div>
      </div>
      {/* Дар телефон саҳифаи китоб менюи поёнро нишон намедиҳад */}
      {!isBookReadPage && !(isMobile && isBookDetailPage) && <Navigation />}
      {!isBookReadPage && <InstallPrompt />}
    </div>
  )
}

export default Layout


