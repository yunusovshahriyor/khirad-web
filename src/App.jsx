import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import { AudioPlayerProvider } from './audio/AudioPlayerProvider'
import { Navigate } from 'react-router-dom'
import useIsMobile from './hooks/useIsMobile'

// Дар телефон хатчӯбҳо дар «Китобҳои ман → Захирашуда» ҳастанд
const BookmarksRoute = () => (useIsMobile() ? <Navigate to="/my-books?tab=saved" replace /> : <Bookmarks />)

// Ҳар саҳифа файли алоҳида дорад ва танҳо ҳангоми кушодан бор мешавад
// Агар сайт дар ҳамин вақт нав шуда бошад, файлҳои кӯҳна дигар нестанд —
// он гоҳ саҳифаро як бор аз нав бор мекунем (такрори беохир намешавад)
const lazyPage = (load) => lazy(() => load().then((m) => {
  sessionStorage.removeItem('khirad-chunk-reload')
  return m
}).catch((err) => {
  if (!sessionStorage.getItem('khirad-chunk-reload')) {
    sessionStorage.setItem('khirad-chunk-reload', '1')
    window.location.reload()
    return new Promise(() => {})
  }
  throw err
}))
const Home = lazyPage(() => import('./pages/Home'))
const PaymentResult = lazyPage(() => import('./pages/PaymentResult'))
const AppLogin = lazyPage(() => import('./pages/AppLogin'))
const Search = lazyPage(() => import('./pages/Search'))
const Books = lazyPage(() => import('./pages/Books'))
const Categories = lazyPage(() => import('./pages/Categories'))
const Authors = lazyPage(() => import('./pages/Authors'))
const Favorites = lazyPage(() => import('./pages/Favorites'))
const Bookmarks = lazyPage(() => import('./pages/Bookmarks'))
const MyBooks = lazyPage(() => import('./pages/MyBooks'))
const Contact = lazyPage(() => import('./pages/Contact'))
const Oferta = lazyPage(() => import('./pages/Oferta'))
const Privacy = lazyPage(() => import('./pages/Privacy'))
const Profile = lazyPage(() => import('./pages/Profile'))
const Login = lazyPage(() => import('./pages/Login'))
const Register = lazyPage(() => import('./pages/Register'))
const BookDetail = lazyPage(() => import('./pages/BookDetail'))
const BookRead = lazyPage(() => import('./pages/BookRead.tsx'))
const Notifications = lazyPage(() => import('./pages/Notifications'))
const Subscription = lazyPage(() => import('./pages/Subscription'))

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AudioPlayerProvider>
      <Layout>
        <Suspense fallback={<div className="route-loading" aria-label="Боргирӣ"><span /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/books" element={<Books />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/authors" element={<Authors />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/bookmarks" element={<BookmarksRoute />} />
          <Route path="/my-books" element={<MyBooks />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/oferta" element={<Oferta />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/book/:id/read" element={<BookRead />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/subscription" element={<Subscription />} />
          <Route path="/payment" element={<PaymentResult />} />
          <Route path="/app-login" element={<AppLogin />} />
        </Routes>
        </Suspense>
      </Layout>
      </AudioPlayerProvider>
    </Router>
  )
}

export default App


