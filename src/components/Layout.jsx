import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import Navigation from './Navigation'
import InstallPrompt from './InstallPrompt'
import PullToRefresh from './PullToRefresh'
import useIsMobile from '../hooks/useIsMobile'
import GlobalAudioPlayer from './GlobalAudioPlayer'
import '../styles/Layout.css'

const Layout = ({ children }) => {
  const location = useLocation()
  const isBookDetailPage = location.pathname.startsWith('/book/')
  const isBookReadPage = location.pathname.includes('/read')
  const isMobile = useIsMobile()
  const navigationType = useNavigationType()

  // Ҳангоми гузаштан ба саҳифаи нав аз боло сар мекунем (бозгашт ҷои скроллро нигоҳ медорад)
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])
  // Саҳифаи асосӣ ва саҳифаи китоб дар мобил сарлавҳаи худашро доранд
  const APP_SCREENS = ['/', '/my-books', '/search', '/books', '/categories', '/authors', '/favorites', '/profile', '/contact', '/notifications', '/login', '/register']
  const isAppHome = isMobile && (APP_SCREENS.includes(location.pathname) || (isBookDetailPage && !isBookReadPage))
  // Менюи поён танҳо дар 5 саҳифаи асосӣ (ҷадвалҳои худи меню) намоён аст.
  // Саҳифаҳои дохилӣ (китоб, рӯйхатҳо, категорияҳо, муаллифон, тамос, огоҳиномаҳо,
  // воридшавӣ) тугмаи «Бозгашт» доранд ва меню дар онҳо пинҳон мешавад.
  // /bookmarks тугмаи бозгашт надорад, бинобар ин меню дар он мемонад
  const NAV_TABS = ['/', '/my-books', '/bookmarks', '/search', '/favorites', '/profile']
  const hideNavOnMobile = isMobile && !NAV_TABS.includes(location.pathname.replace(/\/+$/, '') || '/')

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
      <div className={`layout-main ${isBookDetailPage ? 'sidebar-collapsed' : ''} ${isBookReadPage ? 'full-width' : ''} ${isAppHome ? 'app-home' : ''} ${hideNavOnMobile ? 'no-nav' : ''}`}>
        {!isBookReadPage && !isAppHome && <Header />}
        <div className="layout-content" key={refreshKey}>
          {children}
        </div>
      </div>
      {!isBookReadPage && !hideNavOnMobile && <Navigation />}
      {!isBookReadPage && <InstallPrompt />}
      <GlobalAudioPlayer navVisible={isMobile && !isBookReadPage && !hideNavOnMobile} />
    </div>
  )
}

export default Layout


