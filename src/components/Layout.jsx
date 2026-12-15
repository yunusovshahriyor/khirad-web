import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import Navigation from './Navigation'
import InstallPrompt from './InstallPrompt'
import useIsMobile from '../hooks/useIsMobile'
import '../styles/Layout.css'

const Layout = ({ children }) => {
  const location = useLocation()
  const isBookDetailPage = location.pathname.startsWith('/book/')
  const isBookReadPage = location.pathname.includes('/read')
  const isMobile = useIsMobile()
  // Саҳифаи асосии мобилӣ сарлавҳаи худашро дорад
  const isAppHome = isMobile && location.pathname === '/'

  return (
    <div className="layout">
      {!isBookReadPage && <Sidebar />}
      <div className={`layout-main ${isBookDetailPage ? 'sidebar-collapsed' : ''} ${isBookReadPage ? 'full-width' : ''} ${isAppHome ? 'app-home' : ''}`}>
        {!isBookReadPage && !isAppHome && <Header />}
        <div className="layout-content">
          {children}
        </div>
      </div>
      {!isBookReadPage && <Navigation />}
      {!isBookReadPage && <InstallPrompt />}
    </div>
  )
}

export default Layout


