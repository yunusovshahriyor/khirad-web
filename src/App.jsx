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
import MyBooks from './pages/MyBooks'
import Contact from './pages/Contact'
import Profile from './pages/Profile'
import Login from './pages/Login'
import Register from './pages/Register'
import BookDetail from './pages/BookDetail'
import BookRead from './pages/BookRead.tsx'
import Notifications from './pages/Notifications'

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
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="/my-books" element={<MyBooks />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/book/:id/read" element={<BookRead />} />
          <Route path="/notifications" element={<Notifications />} />
        </Routes>
      </Layout>
      </AudioPlayerProvider>
    </Router>
  )
}

export default App


