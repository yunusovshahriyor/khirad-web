import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import { AudioPlayerProvider } from './audio/AudioPlayerProvider'
import Home from './pages/Home'
import Search from './pages/Search'
import Books from './pages/Books'
import Categories from './pages/Categories'
import Authors from './pages/Authors'
import Favorites from './pages/Favorites'
import Bookmarks from './pages/Bookmarks'
import { Navigate } from 'react-router-dom'
import useIsMobile from './hooks/useIsMobile'

// Дар телефон хатчӯбҳо дар «Китобҳои ман → Захирашуда» ҳастанд
const BookmarksRoute = () => (useIsMobile() ? <Navigate to="/my-books?tab=saved" replace /> : <Bookmarks />)
import MyBooks from './pages/MyBooks'
import Contact from './pages/Contact'
import Profile from './pages/Profile'
import Login from './pages/Login'
import Register from './pages/Register'
import BookDetail from './pages/BookDetail'
import BookRead from './pages/BookRead.tsx'
import Notifications from './pages/Notifications'
import Subscription from './pages/Subscription'

function App() {
  return (
    <Router basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AudioPlayerProvider>
      <Layout>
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
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/book/:id/read" element={<BookRead />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/subscription" element={<Subscription />} />
        </Routes>
      </Layout>
      </AudioPlayerProvider>
    </Router>
  )
}

export default App


