import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { syncPublicProfile } from '../lib/publicProfile'
import LegalFooter from './LegalFooter'
import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import Navigation from './Navigation'
import InstallPrompt from './InstallPrompt'
import PullToRefresh from './PullToRefresh'
import { routeTitle, setTitle } from '../lib/pageTitle'
import useIsMobile from '../hooks/useIsMobile'
import GlobalAudioPlayer from './GlobalAudioPlayer'
import '../styles/Layout.css'
import '../styles/DesktopTheme.css'

const Layout = ({ children }) => {
  // Профили кушода (ном ва акс барои шарҳҳо) бо Users ҳамоҳанг мешавад
  useEffect(() => onAuthStateChanged(auth, (u) => { if (u) syncPublicProfile(u.uid) }), [])
  const location = useLocation()
  const isBookDetailPage = location.pathname.startsWith('/book/')
  const isBookReadPage = location.pathname.includes('/read')
  const isMobile = useIsMobile()
  const navigationType = useNavigationType()

  // Ҳангоми гузаштан ба саҳифаи нав аз боло сар мекунем (бозгашт ҷои скроллро нигоҳ медорад)
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
  }, [location.pathname, navigationType])
  // Унвони варақа (саҳифаҳои китоб унвонро худашон мегузоранд)
  useEffect(() => {
    setTitle(routeTitle(location.pathname, location.search))
  }, [location.pathname, location.search])

  // Саҳифаи асосӣ ва саҳифаи китоб дар мобил сарлавҳаи худашро доранд
  const APP_SCREENS = ['/', '/my-books', '/search', '/books', '/categories', '/authors', '/favorites', '/profile', '/contact', '/notifications', '/login', '/register', '/subscription', '/payment', '/oferta', '/privacy', '/app-login']
  const isAppHome = isMobile && (APP_SCREENS.includes(location.pathname) || (isBookDetailPage && !isBookReadPage))
  // Менюи поён танҳо дар 5 саҳифаи асосӣ (ҷадвалҳои худи меню) намоён аст.
  // Саҳифаҳои дохилӣ (китоб, рӯйхатҳо, категорияҳо, муаллифон, тамос, огоҳиномаҳо,
  // воридшавӣ) тугмаи «Бозгашт» доранд ва меню дар онҳо пинҳон мешавад.
  const NAV_TABS = ['/', '/my-books', '/search', '/favorites', '/profile']
  const hideNavOnMobile = isMobile && !NAV_TABS.includes(location.pathname.replace(/\/+$/, '') || '/')

  // Навсозӣ: мундариҷаи саҳифа аз нав сохта мешавад ва маълумотро аз нав мегирад
  const [refreshKey, setRefreshKey] = useState(0)
  // Бе интернет: нишонаи хурд; пас аз пайваст шудан мундариҷа худ нав мешавад
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    let wasOffline = navigator.onLine === false
    const goOffline = () => { wasOffline = true; setOffline(true) }
    const goOnline = () => {
      setOffline(false)
      if (wasOffline) setRefreshKey((k) => k + 1)
      wasOffline = false
    }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  const handleRefresh = useCallback(async () => {
    setRefreshKey((k) => k + 1)
    await new Promise((r) => setTimeout(r, 600))
  }, [])

  return (
    <div className="layout">
      {isMobile && !isBookReadPage && <PullToRefresh onRefresh={handleRefresh} />}
      {/* Дар компютер менюи болоӣ (Header) ҷои менюи паҳлӯро гирифт */}
      {!isBookReadPage && isMobile && <Sidebar />}
      <div className={`layout-main ${isBookDetailPage ? 'sidebar-collapsed' : ''} ${isBookReadPage ? 'full-width' : ''} ${isAppHome ? 'app-home' : ''} ${hideNavOnMobile ? 'no-nav' : ''}`}>
        {!isBookReadPage && !isAppHome && <Header />}
        <div className="layout-content" key={refreshKey}>
          {children}
          {!isMobile && !isBookReadPage && <LegalFooter />}
        </div>
      </div>
      {!isBookReadPage && !hideNavOnMobile && <Navigation />}
      {!isBookReadPage && <InstallPrompt />}
      {offline && (
        <div className={`offline-pill ${!isBookReadPage && !hideNavOnMobile && isMobile ? 'above-nav' : ''}`} role="status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20" /><path d="M8.5 16.4a5 5 0 0 1 7 0" /><path d="M5 12.9a10 10 0 0 1 5.2-2.8" /><path d="M19 12.9a10 10 0 0 0-2.3-1.6" /><path d="M1.4 9a15 15 0 0 1 4.3-2.7" /><path d="M22.6 9A15 15 0 0 0 10.7 5" /><path d="M12 20h.01" /></svg>
          Интернет нест
        </div>
      )}
      <GlobalAudioPlayer navVisible={isMobile && !isBookReadPage && !hideNavOnMobile} />
    </div>
  )
}

export default Layout


