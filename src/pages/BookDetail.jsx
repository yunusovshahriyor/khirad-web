import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import '../styles/BookDetail.css'
import '../styles/BookDetailMobile.css'
import { getBookById, getAllBooks, incrementBookFavorite, decrementBookFavorite, incrementBookBookmark, decrementBookBookmark } from '../firebase/services/booksService'
import { addPurchasedBook, addToFavorites, removeFromFavorites, addToBookmarks, removeFromBookmarks, getUserById, addToWaitingPurchase, removeFromWaitingPurchase } from '../firebase/services/usersService'
import { getAuthorByName } from '../firebase/services/authorsService'
import replay10Icon from '../assats/replay_10.png'
import forward10Icon from '../assats/forward_10.png'
import repeatOneIcon from '../assats/repeat_one.png'
import useIsMobile from '../hooks/useIsMobile'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import SignInSheet, { Toast } from '../components/SignInSheet'
import MobileAudioPlayer, { readSavedPosition, readSavedRate } from '../components/MobileAudioPlayer'

const BookDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('audio')
  const [book, setBook] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [similarBooks, setSimilarBooks] = useState([])
  const [author, setAuthor] = useState(null)
  const [authorBooks, setAuthorBooks] = useState([])
  const [isAuthorInfoExpanded, setIsAuthorInfoExpanded] = useState(false)
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false)
  const [isPlayerOpen, setIsPlayerOpen] = useState(false)
  const [currentTrack, setCurrentTrack] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isRepeatOne, setIsRepeatOne] = useState(false)
  const [purchasedTracks, setPurchasedTracks] = useState([])
  const [isFavorite, setIsFavorite] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [userId, setUserId] = useState(null)
  const [showSharePopup, setShowSharePopup] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [showPurchasePopup, setShowPurchasePopup] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('card')
  const [showPaymentCheckPopup, setShowPaymentCheckPopup] = useState(false)
  const [currentUserData, setCurrentUserData] = useState(null)
  const [currentPaymentMethod, setCurrentPaymentMethod] = useState('')
  const audioRef = useRef(null)
  const isMobile = useIsMobile()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isScrolled, setIsScrolled] = useState(false)

  // Панели боло ҳангоми ворақзанӣ замина ва номи китобро мегирад
  useEffect(() => {
    if (!isMobile) return
    const onScroll = () => setIsScrolled(window.scrollY > 260)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isMobile])

  const [signInPrompt, setSignInPrompt] = useState(null)
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)
  const showToast = (message, type = 'info') => {
    clearTimeout(toastTimer.current)
    setToast({ message, type, id: Date.now() })
    toastTimer.current = setTimeout(() => setToast(null), 3200)
  }
  useEffect(() => () => clearTimeout(toastTimer.current), [])

  useEffect(() => {
    // Корбари воридшуда аз Firebase Auth муайян карда мешавад;
    // localStorage танҳо ҳамчун захира то ҷавоби Auth истифода мешавад.
    const storedUserId = localStorage.getItem('userId')
    if (storedUserId) {
      setUserId(storedUserId)
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        localStorage.setItem('userId', user.uid)
        setUserId(user.uid)
      } else {
        setUserId(null)
      }
    })
    return () => unsubscribe()
  }, [])

  // ID-и корбари ҷорӣ: аввал Firebase Auth, баъд state
  const getCurrentUserId = () => auth.currentUser?.uid || userId

  useEffect(() => {
    const fetchBook = async () => {
      try {
        setLoading(true)
        const bookData = await getBookById(id)
        console.log('Book data:', bookData)
        console.log('voiceRecorder:', bookData?.voiceRecorder)
        console.log('All book fields:', Object.keys(bookData || {}))
        setBook(bookData)
        setError(null)
        
        // Санҷидани favorite, bookmark ва books_waiting_purchase
        const currentUserId = getCurrentUserId()
        if (currentUserId && id) {
          try {
            const userData = await getUserById(currentUserId)
            if (userData) {
              const favoriteBooks = userData.favoriteBooks || []
              const bookmarks = userData.bookmarks || []
              const purchasedBooks = userData.purchasedBooks || []
              
              setIsFavorite(favoriteBooks.includes(id))
              setIsBookmarked(bookmarks.includes(id))
              
              // Санҷидани оё китоб харида шудааст
              if (purchasedBooks.includes(id)) {
                setPurchasedTracks(prev => prev.includes(id) ? prev : [...prev, id])
              }
              
              // Тафтиш кардани оё китоб дар books_waiting_purchase мавҷуд аст
              const booksWaitingPurchase = userData.books_waiting_purchase || []
              const waitingPurchaseItem = booksWaitingPurchase.find(
                item => (typeof item === 'string' ? item === id : item.bookId === id)
              )
              
              if (waitingPurchaseItem) {
                setCurrentUserData(userData)
                setCurrentPaymentMethod(
                  typeof waitingPurchaseItem === 'object' 
                    ? waitingPurchaseItem.paymentMethod || 'Банковская карта'
                    : 'Банковская карта'
                )
                setShowPaymentCheckPopup(true)
              }
            }
          } catch (userErr) {
            console.error('Хатогии гирифтани маълумоти корбар:', userErr)
          }
        }
        
        // Агар китоб аудио набошад, табҳои "МАЪЛУМОТ" -ро фаъол кунед
        const isAudio = bookData?.narrator || bookData?.audioTracks?.length > 0 || bookData?.category === 'Аудио китобҳо' || bookData?.type === 'audio'
        if (!isAudio) {
          setActiveTab('info')
        }
        
        // Гирифтани китобҳои монанди - танҳо китобҳои ҳамон категория
        try {
          const allBooks = await getAllBooks()
          const bookCategory = bookData?.category || bookData?.categoryName || ''
          const similar = allBooks
            .filter(b => {
              const bookCat = b.category || b.categoryName || ''
              return b.id !== id && bookCat === bookCategory && bookCategory !== ''
            })
          setSimilarBooks(similar)
        } catch (similarErr) {
          console.error('Хатогии гирифтани китобҳои монанди:', similarErr)
          setSimilarBooks([])
        }
        
        // Гирифтани маълумоти нависанда
        setIsAuthorInfoExpanded(false)
        if (bookData?.author) {
          try {
            const authorData = await getAuthorByName(bookData.author)
            if (authorData) {
              setAuthor(authorData)
              // Гирифтани китобҳои нависанда
              try {
                const allBooks = await getAllBooks()
                const authorBooksList = allBooks
                  .filter(b => {
                    const bookAuthor = b.author || ''
                    return b.id !== id && (bookAuthor === bookData.author || bookAuthor.trim() === bookData.author.trim())
                  })
                setAuthorBooks(authorBooksList)
              } catch (authorBooksErr) {
                console.error('Хатогии гирифтани китобҳои нависанда:', authorBooksErr)
                setAuthorBooks([])
              }
            } else {
              setAuthor(null)
              setAuthorBooks([])
            }
          } catch (authorErr) {
            console.error('Хатогии гирифтани маълумоти нависанда:', authorErr)
            setAuthor(null)
            setAuthorBooks([])
          }
        } else {
          setAuthor(null)
          setAuthorBooks([])
        }
      } catch (err) {
        console.error('Хатогии гирифтани китоб:', err)
        setError('Китоб ёфт нашуд')
        // Барои ибтидо, маълумоти намунавӣ истифода мешавад
        setBook({
          id: id || '1',
          title: 'Сарватмандтарин марди Бобил',
          author: 'Ҷорҷ Сэмюэл Клэйсон',
          reads: 72,
          price: 40,
          rating: 4.5,
          narrator: 'Муаллиф',
          duration: '18 соат 10 дақиқа',
          cover: '/api/placeholder/200/300',
          description: 'Китоби машҳури Ҷорҷ Сэмюэл Клэйсон дар бораи молия ва сарватманд шудан...',
          publisher: 'Ношири китоб',
          category: 'Китобҳои хориҷӣ',
        })
        setSimilarBooks([])
      } finally {
        setLoading(false)
      }
    }

    if (id) {
      fetchBook()
    }
  }, [id, userId])

  // Аз саҳифаи хондан бо ?buy=1 омадан: варақаи харид худ ба худ кушода мешавад
  useEffect(() => {
    if (!loading && book && searchParams.get('buy') === '1') {
      setShowPurchasePopup(true)
      const next = new URLSearchParams(searchParams)
      next.delete('buy')
      setSearchParams(next, { replace: true })
    }
  }, [loading, book, searchParams, setSearchParams])

  // Автоматик play кардани аудио ҳангоми кушода шудани MediaPlayer
  useEffect(() => {
    if (isPlayerOpen && currentTrack && audioRef.current) {
      // Барои намуна, URL-и аудио метавонад дар track мавҷуд бошад
      // Агар URL мавҷуд набошад, ман намунавӣ истифода мекунам
      const audioUrl = currentTrack.audioUrl || `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${currentTrack.id}.mp3`
      
      const audio = audioRef.current
      audio.src = audioUrl
      audio.defaultPlaybackRate = readSavedRate()
      audio.playbackRate = audio.defaultPlaybackRate
      // Аз ҳамон ҷое ки қаблан монда буд, давом медиҳад
      const saved = book?.id ? readSavedPosition(book.id) : null
      if (saved && String(saved.trackId) === String(currentTrack.id) && saved.time > 5) {
        audio.addEventListener('loadedmetadata', () => {
          if (!audio.duration || saved.time < audio.duration - 5) audio.currentTime = saved.time
        }, { once: true })
      }
      audio.play().catch(err => {
        console.error('Хатогии play кардани аудио:', err)
        setIsPlaying(false)
      })
    }
  }, [isPlayerOpen, currentTrack])

  // Идораи вақт ва duration
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const updateTime = () => setCurrentTime(audio.currentTime)
    const updateDuration = () => setDuration(audio.duration)
    const handleEnded = () => {
      if (isRepeatOne) {
        // Агар repeat one фаъол бошад, треки ҷорӣ аз нав плей мешавад
        audio.currentTime = 0
        audio.play().catch(err => {
          console.error('Хатогии play кардани аудио:', err)
          setIsPlaying(false)
        })
      } else if (audio.dataset.stopAtEnd === '1') {
        // Таймери хоб: «охири боб»
        setIsPlaying(false)
      } else {
        // Ба боби навбатӣ худкор мегузарад
        autoAdvanceRef.current?.()
      }
    }

    audio.addEventListener('timeupdate', updateTime)
    audio.addEventListener('loadedmetadata', updateDuration)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('timeupdate', updateTime)
      audio.removeEventListener('loadedmetadata', updateDuration)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [currentTrack, isRepeatOne])

  const autoAdvanceRef = useRef(null)

  // Аудио трекҳо - метавонанд дар Firestore нигоҳ дошта шаванд
  const audioTracks = book?.audioTracks || [
    {
      id: 1,
      title: 'Пешгуфтор',
      subtitle: 'Ободии миллат аз некуаҳволии ҳар як шаҳрванд',
      duration: '02:48',
      size: '00.0 мб / 00.0 мб',
      locked: false,
    },
    {
      id: 2,
      title: 'Хулосаи таърихӣ аз Бобил',
      subtitle: 'Гуфтори 1',
      duration: '17:03',
      size: '00.0 мб / 00.0 мб',
      locked: false,
    },
    {
      id: 3,
      title: 'Марде ки орзуи сарватманд шуданро дошат',
      subtitle: 'гуфтори 2',
      duration: '15:47',
      size: '00.0 мб / 00.0 мб',
      locked: false,
    },
    {
      id: 4,
      title: 'Сарватмандтарин марди Бобил',
      subtitle: 'Гуфтори 3',
      duration: '27:21',
      size: '00.0 мб / 00.0 мб',
      locked: false,
    },
    {
      id: 5,
      title: 'Ҳафт роҳи ҳалли як ҳамёни холӣ',
      subtitle: 'Гуфтори 4',
      duration: '08:03',
      size: '00.0 мб / 00.0 мб',
      locked: true,
    },
    {
      id: 6,
      title: 'Қоидаи якум. Шуруъ ба пури пул кардани',
      subtitle: 'Гуфтори 5',
      duration: '05:17',
      size: '00.0 мб / 00.0 мб',
      locked: true,
    },
    {
      id: 7,
      title: 'Қоидаи дуввум. Назорат кардани хароҷот',
      subtitle: 'Гуфтори 6',
      duration: '05:36',
      size: '00.0 мб / 00.0 мб',
      locked: true,
    },
  ]

  // ── Media Session: плеери система (экрани қулф, панели огоҳиномаҳо, гӯшмонак) ──
  // Ба ҷои «Маркази Хирад / khirad.ru» номи боб, муаллиф ва муқоваи китоб нишон дода мешавад,
  // ва тугмаҳои система (бобҳои қаблӣ/навбатӣ, ±10 сония, ҷустуҷӯ) плеери сайтро идора мекунанд.
  const mediaHandlersRef = useRef({})
  const hasMediaSession = typeof navigator !== 'undefined' && 'mediaSession' in navigator

  useEffect(() => {
    if (!hasMediaSession || !currentTrack || !book) return
    const cover = book.cover && !String(book.cover).startsWith('/api/placeholder') ? book.cover : null
    const artwork = cover
      ? ['96x96', '192x192', '256x256', '384x384', '512x512'].map(sizes => ({ src: cover, sizes }))
      : [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title || book.title || 'Хирад',
        artist: [book.author, book.narrator && `Сапти овоз: ${book.narrator}`].filter(Boolean).join(' · ') || 'Хирад',
        album: book.title ? `${book.title} · Хирад` : 'Хирад',
        artwork
      })
    } catch (e) {
      console.warn('MediaMetadata:', e)
    }
  }, [hasMediaSession, currentTrack, book])

  useEffect(() => {
    if (!hasMediaSession) return
    const ms = navigator.mediaSession
    const call = (name) => (details) => mediaHandlersRef.current[name]?.(details)
    const actions = {
      play: call('play'),
      pause: call('pause'),
      stop: call('stop'),
      previoustrack: call('previoustrack'),
      nexttrack: call('nexttrack'),
      seekbackward: call('seekbackward'),
      seekforward: call('seekforward'),
      seekto: call('seekto')
    }
    Object.entries(actions).forEach(([action, handler]) => {
      try { ms.setActionHandler(action, handler) } catch { /* амал дастгирӣ намешавад */ }
    })
    return () => {
      Object.keys(actions).forEach(action => {
        try { ms.setActionHandler(action, null) } catch { /* ignore */ }
      })
      ms.metadata = null
      ms.playbackState = 'none'
    }
  }, [hasMediaSession])

  useEffect(() => {
    if (!hasMediaSession) return
    navigator.mediaSession.playbackState = currentTrack ? (isPlaying ? 'playing' : 'paused') : 'none'
  }, [hasMediaSession, isPlaying, currentTrack])

  // Мавқеи пахш барои навори пешрафти система (ҳар ~1 сония кифоя аст)
  const lastPositionSync = useRef(0)
  useEffect(() => {
    if (!hasMediaSession || !navigator.mediaSession.setPositionState) return
    const audio = audioRef.current
    if (!audio || !isFinite(duration) || duration <= 0) return
    const now = Date.now()
    if (now - lastPositionSync.current < 900 && isPlaying) return
    lastPositionSync.current = now
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(Math.max(0, currentTime), duration)
      })
    } catch { /* ignore */ }
  }, [hasMediaSession, currentTime, duration, isPlaying])

  if (loading && isMobile) {
    return (
      <div className="book-detail-page bdm">
        <div className="bdm-topbar">
          <button type="button" className="bdm-round" onClick={() => navigate(-1)} aria-label="Бозгашт">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
        </div>
        <div className="bdm-hero bdm-hero-loading">
          <div className="bdm-sk bdm-sk-cover" />
          <div className="bdm-sk bdm-sk-line" />
          <div className="bdm-sk bdm-sk-line short" />
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="book-detail-page">
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <p>Дар ҳоли боргирӣ...</p>
        </div>
      </div>
    )
  }

  if (error && !book) {
    return (
      <div className="book-detail-page">
        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <p>{error}</p>
          <button onClick={() => navigate(-1)}>Бозгашт</button>
        </div>
      </div>
    )
  }

  if (!book) {
    return null
  }

  // Тафтиш кардани намуди китоб (аудио ё не)
  const isAudioBook = book?.narrator || book?.audioTracks?.length > 0 || book?.category === 'Аудио китобҳо' || book?.type === 'audio'

  const renderStars = (rating) => {
    const normalizedRating = Math.max(0, Math.min(5, rating || 0))
    const fullStars = Math.floor(normalizedRating)
    const hasHalfStar = normalizedRating % 1 >= 0.5
    const emptyStars = Math.max(0, 5 - fullStars - (hasHalfStar ? 1 : 0))
    
    return (
      <>
        {'★'.repeat(fullStars)}
        {hasHalfStar && '☆'}
        {'☆'.repeat(emptyStars)}
      </>
    )
  }

  const handlePlayTrack = async (track) => {
    // Тафтиш кардани locked ва харидашуда
    let isBookPurchased = purchasedTracks.includes(book?.id)
    
    // Агар дар state мавҷуд набошад, аз базаи додаҳо тафтиш мекунем
    if (!isBookPurchased && book?.id) {
      try {
        const currentUserId = getCurrentUserId()
        if (currentUserId) {
          const userData = await getUserById(currentUserId)
          if (userData) {
            const purchasedBooks = userData.purchasedBooks || []
            isBookPurchased = purchasedBooks.includes(book.id)
            if (isBookPurchased) {
              setPurchasedTracks(prev => prev.includes(book.id) ? prev : [...prev, book.id])
            }
          }
        }
      } catch (error) {
        console.error('Хатогии тафтиши харидашуда:', error)
      }
    }
    
    // Бобҳои пулакӣ танҳо пас аз харид пахш мешаванд
    const isFree = (Number(book?.price) || 0) <= 0
    if (track.locked && !isBookPurchased && !isFree) {
      showToast('Ин боб пас аз харидани китоб дастрас мешавад')
      handleBuyClick()
      return false
    }

    // Агар треки ҷорӣ бошад ва плей карда истода бошад, онро pause кунед
    if (currentTrack && currentTrack.id === track.id && isPlaying) {
      if (audioRef.current) {
        audioRef.current.pause()
      }
      setIsPlaying(false)
    } else {
      // Агар треки нав бошад ё pause карда истода бошад, онро плей кунед
      setCurrentTrack(track)
      setIsPlayerOpen(true)
      setIsPlaying(true)
    }
  }

  const handleClosePlayer = () => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setIsPlayerOpen(false)
    setIsPlaying(false)
    setCurrentTrack(null)
    setCurrentTime(0)
  }

  const handleTogglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  // 10 сония ба қафо
  const handleRewind10 = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10)
    }
  }

  // 10 сония ба пеш
  const handleForward10 = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = Math.min(audioRef.current.duration, audioRef.current.currentTime + 10)
    }
  }

  const isTrackUnlocked = (track) =>
    !track?.locked || purchasedTracks.includes(book?.id) || (Number(book?.price) || 0) <= 0

  // Боби қаблӣ: агар зиёда аз 3 сония гузашта бошад, боби ҷорӣ аз аввал
  const handlePreviousTrack = () => {
    if (!currentTrack || !audioTracks?.length) return
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0
      return
    }
    const i = audioTracks.findIndex(t => t.id === currentTrack.id)
    if (i > 0) handlePlayTrack(audioTracks[i - 1])
    else if (audioRef.current) audioRef.current.currentTime = 0
  }

  // Боби навбатӣ
  const handleNextTrack = (auto = false) => {
    if (!currentTrack || !audioTracks?.length) return
    const i = audioTracks.findIndex(t => t.id === currentTrack.id)
    const next = audioTracks[i + 1]
    if (!next) {
      setIsPlaying(false)
      if (auto === true) showToast('Китоб ба охир расид', 'success')
      return
    }
    if (auto === true && !isTrackUnlocked(next)) {
      setIsPlaying(false)
      showToast('Бобҳои навбатӣ пас аз харидани китоб дастрас мешаванд')
      return
    }
    handlePlayTrack(next)
  }
  autoAdvanceRef.current = () => handleNextTrack(true)

  // Тугмаҳои плеери система ба ҳамин функсияҳо пайваст мешаванд
  mediaHandlersRef.current = {
    play: () => { audioRef.current?.play().then(() => setIsPlaying(true)).catch(() => {}) },
    pause: () => { audioRef.current?.pause(); setIsPlaying(false) },
    stop: () => handleClosePlayer(),
    previoustrack: () => handlePreviousTrack(),
    nexttrack: () => handleNextTrack(),
    seekbackward: (d) => {
      const a = audioRef.current
      if (a) a.currentTime = Math.max(0, a.currentTime - (d?.seekOffset || 10))
    },
    seekforward: (d) => {
      const a = audioRef.current
      if (a) a.currentTime = Math.min(a.duration || Infinity, a.currentTime + (d?.seekOffset || 10))
    },
    seekto: (d) => {
      const a = audioRef.current
      if (!a || d?.seekTime == null) return
      if (d.fastSeek && 'fastSeek' in a) a.fastSeek(d.seekTime)
      else a.currentTime = d.seekTime
      setCurrentTime(d.seekTime)
    }
  }

  // Repeat one
  const handleRepeatOne = () => {
    setIsRepeatOne(!isRepeatOne)
  }

  // Кушодани попапи харид
  const handleBuyClick = () => {
    setShowPurchasePopup(true)
  }

  // Пӯшидани попапи харид
  const handleClosePurchasePopup = () => {
    setShowPurchasePopup(false)
  }

  // Харид кардани китоб
  const handleBuy = async () => {
    try {
      const currentUserId = getCurrentUserId()
      
      if (!currentUserId) {
        setShowPurchasePopup(false)
        setSignInPrompt({
          icon: 'cart',
          title: 'Барои харид ворид шавед',
          text: 'Китобҳои харидашуда ба ҳисоби шумо пайваст мешаванд, то дар ҳама дастгоҳҳо дастрас бошанд.'
        })
        return
      }

      if (!book || !book.id) {
        showToast('Маълумоти китоб нодуруст аст.', 'error')
        return
      }

      // Гузаронидани маълумоти усули пардохт
      const paymentMethodName = selectedPaymentMethod === 'card' ? 'Банковская карта' : 'Душанбе Сити'
      
      // Агар усули пардохт "Душанбе Сити" бошад, силкоро кушоед
      if (selectedPaymentMethod === 'dushanbe') {
        // Ҳисоб кардани нархи ниҳоӣ
        const priceInfo = calculatePrice()
        const finalPrice = Math.round(priceInfo.final)
        
        // Кушодани силкаи пардохт бо нархи китоб
        const expressPayUrl = `http://pay.expresspay.tj/qr/index.php?qr=251206164229530&w=5058270378535578&a=133&c=&s=${finalPrice}`
        window.open(expressPayUrl, '_blank')
        
        // Илова кардани китоб ба рӯйхати интизории харид
        await addToWaitingPurchase(currentUserId, book.id, paymentMethodName)
        
        // Пӯшидани попап
        setShowPurchasePopup(false)
        
        // Огоҳӣ додан ба корбар
        showToast('Системаи пардохт кушода шуд. Пас аз пардохт китоб ба шумо дастрас мешавад.', 'success')
      } else {
        // Барои усули дигари пардохт (карта)
        await addToWaitingPurchase(currentUserId, book.id, paymentMethodName)
        
        // Пӯшидани попап
        setShowPurchasePopup(false)
        
        // Огоҳӣ додан ба корбар
        showToast(`Китоб ба рӯйхати интизории харид илова шуд (${paymentMethodName}).`, 'success')
      }
      
    } catch (error) {
      console.error('Хатогии илова кардани ба рӯйхати интизории харид:', error)
      showToast('Китоб ба рӯйхати интизорӣ илова нашуд. Лутфан баъдтар такрор кунед.', 'error')
    }
  }

  // Ҳисоб кардани нархи ниҳоӣ бо тахфиф
  const calculatePrice = () => {
    const originalPrice = book?.price || 0
    // Барои намуна, тахфиф 20% мегирем (дар амал, ин маълумот аз базаи додаҳо омада метавонад)
    const discountPercent = 20
    const discountAmount = (originalPrice * discountPercent) / 100
    const finalPrice = originalPrice - discountAmount
    return {
      original: originalPrice,
      discount: discountPercent,
      discountAmount: discountAmount,
      final: finalPrice
    }
  }

  // Идораи Favorite - Optimistic Update
  const handleFavorite = async () => {
    const currentUserId = getCurrentUserId()
    if (!currentUserId) {
      setSignInPrompt({
        icon: 'heart',
        title: 'Китобро писанд кардан мехоҳед?',
        text: 'Ворид шавед, то китобҳои писандидаатон дар рӯйхати «Писанддидаҳо» нигоҳ дошта шаванд.'
      })
      return
    }

    if (!book?.id) return

    // Optimistic update - дарҳол иваз кардани state
    const previousFavoriteState = isFavorite
    setIsFavorite(!isFavorite)

    try {
      if (previousFavoriteState) {
        await removeFromFavorites(currentUserId, book.id)
        // Кам кардани favorite дар китоб
        await decrementBookFavorite(book.id)
      } else {
        await addToFavorites(currentUserId, book.id)
        // Зиёд кардани favorite дар китоб
        await incrementBookFavorite(book.id)
      }
    } catch (error) {
      console.error('Хатогии идораи favorite:', error)
      // Rollback - баргардонидани state-и қаблӣ
      setIsFavorite(previousFavoriteState)
      showToast('Писанд кардан нашуд. Лутфан баъдтар такрор кунед.', 'error')
    }
  }

  // Идораи Bookmark - Optimistic Update
  const handleBookmark = async () => {
    const currentUserId = getCurrentUserId()
    if (!currentUserId) {
      setSignInPrompt({
        icon: 'bookmark',
        title: 'Китобро нигоҳ доштан мехоҳед?',
        text: 'Ворид шавед, то китобҳои нигоҳдошта дар «Китобҳои ман» ҳамеша дастрас бошанд.'
      })
      return
    }

    if (!book?.id) return

    // Optimistic update - дарҳол иваз кардани state
    const previousBookmarkState = isBookmarked
    setIsBookmarked(!isBookmarked)

    try {
      if (previousBookmarkState) {
        await removeFromBookmarks(currentUserId, book.id)
        // Кам кардани bookmark дар китоб
        await decrementBookBookmark(book.id)
      } else {
        await addToBookmarks(currentUserId, book.id)
        // Зиёд кардани bookmark дар китоб
        await incrementBookBookmark(book.id)
      }
    } catch (error) {
      console.error('Хатогии идораи bookmark:', error)
      // Rollback - баргардонидани state-и қаблӣ
      setIsBookmarked(previousBookmarkState)
      showToast('Нигоҳ доштан нашуд. Лутфан баъдтар такрор кунед.', 'error')
    }
  }

  // Кушодани попапи Share
  const handleShare = () => {
    setShareUrl(window.location.href)
    setShowSharePopup(true)
  }

  // Пӯшидани попапи Share
  const handleCloseSharePopup = () => {
    setShowSharePopup(false)
  }

  // Копи кардани URL
  const handleCopyUrl = () => {
    const url = shareUrl || window.location.href
    navigator.clipboard.writeText(url).then(() => {
      showToast('Пайванд нусхабардорӣ шуд', 'success')
    }).catch(err => {
      console.error('Хатогии копи кардани URL:', err)
      showToast('Пайванд нусхабардорӣ нашуд', 'error')
    })
  }

  // Share ба X (Twitter)
  const handleShareX = () => {
    const url = encodeURIComponent(window.location.href)
    const text = encodeURIComponent(book?.title || '')
    window.open(`https://twitter.com/intent/tweet?url=${url}&text=${text}`, '_blank')
  }

  // Share ба Facebook
  const handleShareFacebook = () => {
    const url = encodeURIComponent(window.location.href)
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank')
  }

  // Share ба WhatsApp
  const handleShareWhatsApp = () => {
    const url = encodeURIComponent(window.location.href)
    const text = encodeURIComponent(book?.title || '')
    window.open(`https://wa.me/?text=${text}%20${url}`, '_blank')
  }

  // Share ба Email
  const handleShareEmail = () => {
    const url = window.location.href
    const subject = encodeURIComponent(book?.title || '')
    const body = encodeURIComponent(`Ҳангоми ин китоб: ${book?.title}\n\n${url}`)
    window.location.href = `mailto:?subject=${subject}&body=${body}`
  }

  // Share ба Telegram
  const handleShareTelegram = () => {
    const url = encodeURIComponent(window.location.href)
    const text = encodeURIComponent(book?.title || '')
    window.open(`https://t.me/share/url?url=${url}&text=${text}`, '_blank')
  }

  // Тағйир додани вақт дар progress bar
  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '00:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const formatDuration = (timeString) => {
    // Агар timeString дар формати "MM:SS" бошад
    if (timeString && typeof timeString === 'string') {
      return timeString
    }
    return formatTime(duration)
  }

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0

  // Тафтиш: оё description бештар аз 5 сатр дорад ё не (ё ба таври визуалӣ аз 5 сатри матн зиёд бошад)
  const descriptionText = book?.description || ''
  const descriptionLines = descriptionText
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
  const approximateCharsPerLine = 80
  const shouldShowDescriptionToggle =
    descriptionLines.length > 5 ||
    descriptionText.length > 5 * approximateCharsPerLine

  const bookPrice = Number(book.price) || 0
  const isFreeBook = bookPrice <= 0
  const isPurchased = purchasedTracks.includes(book?.id)
  const canOpen = isFreeBook || isPurchased
  const hasCoverImage = book.cover && !String(book.cover).startsWith('/api/placeholder')
  const hasPdf = Boolean(book.fullPdfUrl || book.urlFile || book.fullUrl || book.demoUrl || book.demoPdfUrl || book.pdfUrl || book.pdf)

  // Хондан барои ҳама: харидорон 100%, дигарон 10%-и китобро мехонанд
  const handleMobileRead = () => navigate(`/book/${book.id}/read`)

  const handleMobileListen = () => {
    setActiveTab('audio')
    if (!audioTracks.length) return
    // Аз боби охирин гӯшкардашуда давом медиҳад
    const saved = readSavedPosition(book.id)
    const resume = saved && audioTracks.find(t => String(t.id) === String(saved.trackId))
    handlePlayTrack(resume && isTrackUnlocked(resume) ? resume : audioTracks[0])
  }

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: book.title, text: book.author || '', url: window.location.href })
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    handleShare()
  }

  // «15 соат 48 дақиқа» → 15 с 48 дақ (рақамҳо калон, воҳидҳо хурд)
  const renderDuration = (raw) => {
    const text = String(raw || '')
    const h = text.match(/(\d+)\s*(соат|ч|h)/i)
    const m = text.match(/(\d+)\s*(дақ|мин|m)/i)
    const clock = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
    const hours = h ? Number(h[1]) : clock ? Number(clock[1]) : null
    const mins = m ? Number(m[1]) : clock ? Number(clock[2]) : null
    if (hours == null && mins == null) return text
    return (
      <>
        {hours ? <>{hours}<small>с</small></> : null}
        {hours && mins ? ' ' : null}
        {mins || !hours ? <>{mins || 0}<small>дақ</small></> : null}
      </>
    )
  }

  const mobileHero = (
    <>
      <div className={`bdm-topbar ${isScrolled ? 'scrolled' : ''}`}>
        <button type="button" className="bdm-round" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} aria-label="Бозгашт">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <span className="bdm-topbar-title">{book.title}</span>
        <div className="bdm-topbar-actions">
          <button type="button" className={`bdm-round ${isBookmarked ? 'on' : ''}`} onClick={handleBookmark} aria-label="Нигоҳ доштан">
            <svg viewBox="0 0 24 24" fill={isBookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>
          </button>
          <button type="button" className="bdm-round" onClick={handleNativeShare} aria-label="Фиристодан">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>
          </button>
        </div>
      </div>

      <div className="bdm-hero">
        {hasCoverImage && <img className="bdm-hero-bg" src={book.cover} alt="" aria-hidden="true" />}
        <div className={`bdm-cover ${hasCoverImage ? '' : 'broken'}`}>
          {hasCoverImage && (
            <img src={book.cover} alt={book.title} onError={(e) => e.currentTarget.parentElement.classList.add('broken')} />
          )}
          <div className="bdm-cover-empty">{book.title}</div>
        </div>
        <h1 className="bdm-title">{book.title}</h1>
        {book.author ? (
          <Link to={`/books?author=${encodeURIComponent(book.author)}`} className="bdm-author">{book.author}</Link>
        ) : (
          <span className="bdm-author">Муаллиф номаълум</span>
        )}
        {(book.narrator || book.voiceRecorder) && (
          <p className="bdm-narrator">Сапти овоз: {book.narrator || book.voiceRecorder}</p>
        )}
      </div>

      <div className="bdm-stats">
        <div className="bdm-stat">
          <strong>
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
            {Number(book.rating) > 0 ? Number(book.rating).toFixed(1) : '—'}
          </strong>
          <span>Баҳо</span>
        </div>
        {isAudioBook && book.duration ? (
          <div className="bdm-stat">
            <strong className="bdm-duration">{renderDuration(book.duration)}</strong>
            <span>Давомнокӣ</span>
          </div>
        ) : (book.pages || book.pageCount) ? (
          <div className="bdm-stat"><strong>{book.pages || book.pageCount}</strong><span>Саҳифа</span></div>
        ) : book.duration ? (
          <div className="bdm-stat">
            <strong className="bdm-duration">{renderDuration(book.duration)}</strong>
            <span>Давомнокӣ</span>
          </div>
        ) : null}
        <div className="bdm-stat"><strong>{Number(book.reads) || 0}</strong><span>Мутолиа</span></div>
        <div className="bdm-stat">
          <strong className="bdm-formats">
            {hasPdf && <em>PDF</em>}
            {isAudioBook && <em>Аудио</em>}
            {!hasPdf && !isAudioBook && <em>PDF</em>}
          </strong>
          <span>{hasPdf && isAudioBook ? 'Форматҳо' : 'Формат'}</span>
        </div>
      </div>

      {(() => {
        // Як сатр: писандида · хондан/гӯш кардан · харидан
        const favBtn = (
          <button
            type="button"
            className={`bdm-btn bdm-btn-icon ${isFavorite ? 'on' : ''}`}
            onClick={handleFavorite}
            aria-label={isFavorite ? 'Аз писандидаҳо нест кардан' : 'Ба писандидаҳо илова кардан'}
          >
            <svg viewBox="0 0 24 24" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19.5 12.6 12 20l-7.5-7.4a4.8 4.8 0 0 1 6.8-6.8l.7.7.7-.7a4.8 4.8 0 0 1 6.8 6.8z" /></svg>
          </button>
        )
        const readIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" /></svg>
        const listenIcon = <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>
        const buttons = []
        if (isAudioBook && canOpen) buttons.push({ key: 'listen', label: 'Гӯш кардан', icon: listenIcon, onClick: handleMobileListen })
        if (hasPdf) buttons.push({ key: 'read', label: 'Хондан', icon: readIcon, onClick: handleMobileRead })
        if (!canOpen) buttons.push({ key: 'buy', label: `Харидан · ${bookPrice} смн`, onClick: handleBuyClick, buy: true })
        // Тугмаи «Харидан» ҳамеша асосӣ (сабз) аст; агар набошад, тугмаи аввал
        const primaryKey = buttons.find((b) => b.buy)?.key || buttons[0]?.key
        return (
          <div className="bdm-actions">
            {favBtn}
            {buttons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                className={`bdm-btn ${btn.key === primaryKey ? 'bdm-btn-primary' : 'bdm-btn-soft'}`}
                onClick={btn.onClick}
              >
                {btn.icon && <span className="bdm-btn-ico" aria-hidden="true">{btn.icon}</span>}
                {btn.label}
              </button>
            ))}
          </div>
        )
      })()}

      {book.description && !isAudioBook && (
        <section className="bdm-card">
          <h2>Дар бораи китоб</h2>
          <p className={`bdm-desc ${isDescriptionExpanded ? 'open' : ''}`}>{book.description}</p>
          {shouldShowDescriptionToggle && (
            <button type="button" className="bdm-link" onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}>
              {isDescriptionExpanded ? 'Камтар' : 'Бештар хондан'}
            </button>
          )}
        </section>
      )}
    </>
  )

  return (
    <div className={`book-detail-page ${isMobile ? 'bdm' : ''}`}>
      <SignInSheet
        open={!!signInPrompt}
        onClose={() => setSignInPrompt(null)}
        icon={signInPrompt?.icon}
        title={signInPrompt?.title}
        text={signInPrompt?.text}
      />
      <Toast toast={toast} />
      {isMobile && mobileHero}
      {!isMobile && (
      <div className="book-detail-main-section">
        <div className="book-detail-left">
          <h1 className="book-detail-title">{book.title}</h1>
          <p className="book-detail-author">
            Муаллиф:{' '}
            {book.author ? (
              <Link 
                to={`/books?author=${encodeURIComponent(book.author)}`}
                className="book-detail-author-link"
              >
                {book.author}
              </Link>
            ) : (
              'Номаълум'
            )}
            {(book.voiceRecorder || book.voiceRecorder === '') && (
              <span className="book-detail-voice-recorder"> | Сапти овоз: {book.voiceRecorder || 'Номаълум'}</span>
            )}
          </p>
          {book.narrator && (
            <p className="book-detail-narrator">Сапти овоз: {book.narrator}</p>
          )}
          <div className="book-detail-rating-duration">
            <div className="book-detail-rating">
              <span className="book-detail-stars">{renderStars(book.rating)}</span>
              <span className="book-detail-rating-value">{book.rating?.toFixed(1) || '0.0'}</span>
            </div>
            {book.duration && (
              <span className="book-detail-duration">{book.duration}</span>
            )}
          </div>
          <div className="book-description-wrapper">
            <p className={`book-detail-synopsis ${isDescriptionExpanded ? 'expanded' : ''}`}>
              {book.description}
              {shouldShowDescriptionToggle && (
                <span className="description-toggle-wrapper">
                  {' '}
                  <button 
                    className="description-toggle-btn"
                    onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}>
                    {isDescriptionExpanded ? 'Камтар' : 'Бештар'}
                  </button>
                </span>
              )}
            </p>
          </div>
          <div className="book-detail-actions">
            <button className="btn-buy" onClick={handleBuyClick}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="9" cy="21" r="1"></circle>
                <circle cx="20" cy="21" r="1"></circle>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
              </svg>
              Харидан
            </button>
            <button 
              className="btn-read"
              onClick={handleBuyClick}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
              Хондан
            </button>
            <div className="book-detail-icon-actions">
              <button 
                className={`icon-btn icon-favorite ${isFavorite ? 'active' : ''}`} 
                title={isFavorite ? "Аз писанддидаҳо нест кардан" : "Ба писанддидаҳо илова кардан"}
                onClick={handleFavorite}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                </svg>
              </button>
              <button 
                className={`icon-btn icon-bookmark ${isBookmarked ? 'active' : ''}`} 
                title={isBookmarked ? "Аз нигоҳдоштаҳо нест кардан" : "Ба нигоҳдоштаҳо илова кардан"}
                onClick={handleBookmark}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill={isBookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                </svg>
              </button>
              <button className="icon-btn icon-share" title="Share" onClick={handleShare}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="18" cy="5" r="3"></circle>
                  <circle cx="6" cy="12" r="3"></circle>
                  <circle cx="18" cy="19" r="3"></circle>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                </svg>
              </button>
            </div>
          </div>
        </div>
        <div className="book-detail-right">
          <div className="book-cover-3d">
            <img src={book.cover} alt={book.title} />
          </div>
        </div>
      </div>
      )}

      <div className="book-detail-content">

        <div className={`book-tabs ${!isAudioBook ? 'single' : ''}`}>
          {isAudioBook && (
            <button
              className={`tab ${activeTab === 'audio' ? 'active' : ''}`}
              onClick={() => setActiveTab('audio')}
            >
              АУДИО
            </button>
          )}
          <button
            className={`tab ${activeTab === 'info' ? 'active' : ''}`}
            onClick={() => setActiveTab('info')}
          >
            МАЪЛУМОТ
          </button>
        </div>

        {activeTab === 'audio' && isAudioBook && (
          <div className="audio-tracks">
            {audioTracks.map((track) => {
              const isCurrentTrack = currentTrack && currentTrack.id === track.id
              const isTrackPlaying = isCurrentTrack && isPlaying
              // Агар китоб харида шуда бошад, ҳамаи трекҳо кушода мешаванд
              // Ин тафтиш дар handlePlayTrack низ амалӣ карда мешавад
              const isBookPurchased = purchasedTracks.includes(book?.id)
              const isTrackUnlocked = !track.locked || isBookPurchased
              
              return (
                <div 
                  key={track.id} 
                  className={`audio-track ${isCurrentTrack ? 'active' : ''} ${isTrackPlaying ? 'playing' : ''} ${!isTrackUnlocked ? 'locked' : ''}`}
                  onClick={() => handlePlayTrack(track)}
                >
                <button 
                  className="play-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePlayTrack(track)
                  }}
                >
                  {isTrackPlaying ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                      <rect x="6" y="4" width="4" height="16"></rect>
                      <rect x="14" y="4" width="4" height="16"></rect>
                    </svg>
                  ) : (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                      <polygon points="5 3 19 12 5 21 5 3"></polygon>
                    </svg>
                  )}
                </button>
                <div className="track-info">
                  <h4 className="track-title">{track.title}</h4>
                  <p className="track-subtitle">{track.subtitle}</p>
                  <p className="track-duration">{track.duration}</p>
                </div>
                <div className="track-actions">
                  {!isTrackUnlocked ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ffd700" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                  ) : (
                    <button className="download-button">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                    </button>
                  )}
                  <p className="track-size">{track.size}</p>
                </div>
                </div>
              )
            })}
          </div>
        )}

        {activeTab === 'info' && (
          <div className="book-info-tab">
            {isMobile && isAudioBook && book.description && (
              <div className="bdm-info-desc">
                <h2>Дар бораи китоб</h2>
                <p className={`bdm-desc ${isDescriptionExpanded ? 'open' : ''}`}>{book.description}</p>
                {shouldShowDescriptionToggle && (
                  <button type="button" className="bdm-link" onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}>
                    {isDescriptionExpanded ? 'Камтар' : 'Бештар хондан'}
                  </button>
                )}
              </div>
            )}
            <div className="book-info-section">
              <h3 className="book-info-section-title">Маълумоти китоб:</h3>
            <p className="book-description">{book.description}</p>
            </div>
            
            <div className="book-meta">
              {book.price !== undefined && book.price !== null && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Нарх:</span>
                  <span className="book-meta-value">{book.price} сомонӣ</span>
            </div>
              )}
              
              {book.author && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Муаллиф:</span>
                  <span className="book-meta-value">
                    <Link 
                      to={`/books?author=${encodeURIComponent(book.author)}`}
                      className="book-detail-author-link"
                    >
                      {book.author}
                    </Link>
                  </span>
          </div>
        )}
              
              {book.publisher && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Ношир:</span>
                  <span className="book-meta-value">{book.publisher}</span>
                </div>
              )}
              
              {(book.year || book.publishedYear) && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Соли табъ:</span>
                  <span className="book-meta-value">{book.year || book.publishedYear}</span>
                </div>
              )}
              
              {book.category && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Дастабандӣ:</span>
                  <span className="book-meta-value">{book.category}</span>
                </div>
              )}
              
              {(book.pages || book.pageCount) && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Шумори саҳифаҳо:</span>
                  <span className="book-meta-value">{book.pages || book.pageCount}</span>
                </div>
              )}
              
              {book.reads !== undefined && book.reads !== null && (
                <div className="book-meta-item">
                  <span className="book-meta-label">Шумори мутолиа:</span>
                  <span className="book-meta-value">{book.reads}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {similarBooks.length > 0 && (
        <div className="similar-books-section">
          <h2 className="similar-books-title">Дигар китобҳои ин категория:</h2>
          <div className="similar-books-grid">
            {similarBooks.map((similarBook) => (
              <Link key={similarBook.id} to={`/book/${similarBook.id}`} className="similar-book-card">
                <div className="similar-book-cover">
                  {similarBook.cover && similarBook.cover !== '/api/placeholder/150/200' ? (
                    <img src={similarBook.cover} alt={similarBook.title} />
                  ) : (
                    <div className="similar-book-placeholder">
                      <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                      </svg>
                    </div>
                  )}
                </div>
                {isMobile && <span className="bdm-mini-title">{similarBook.title}</span>}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Блоки нависанда */}
      {author && (
        <div className="author-section">
          <h2 className="author-section-header">Нависанда:</h2>
          <div className="author-section-wrapper">
            <div className="author-section-content">
              <div className="author-section-image-wrapper">
                {author.image || author.imageUrl ? (
                  <img 
                    src={author.image || author.imageUrl} 
                    alt={author.name || book?.author} 
                    className="author-section-image"
                  />
                ) : (
                  <div className="author-section-placeholder">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                      <circle cx="9" cy="7" r="4"></circle>
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                      <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                    </svg>
                  </div>
                )}
              </div>
              <div className="author-section-details">
                <h2 className="author-section-name">{author.name || book?.author}</h2>
                {authorBooks.length > 0 && (
                  <p className="author-section-books-count">
                    {authorBooks.length} {authorBooks.length === 1 ? 'китоб' : 'китоб'}
                  </p>
                )}
                {(author.info || author.bio) && (() => {
                  const authorInfo = author.info || author.bio || ''
                  const infoLines = authorInfo
                    .split(/\r?\n/)
                    .filter((line) => line.trim().length > 0)
                  const approximateCharsPerLine = 80
                  const shouldShowToggle =
                    infoLines.length > 5 ||
                    authorInfo.length > 5 * approximateCharsPerLine
                  
                  return (
                    <div className="author-section-info-wrapper">
                      <p className={`author-section-info ${!isAuthorInfoExpanded ? '' : 'expanded'}`}>
                        {authorInfo}
                        {shouldShowToggle && (
                          <span className="author-section-toggle-wrapper">
                            {' '}
                            <button 
                              className="author-section-toggle-btn"
                              onClick={() => setIsAuthorInfoExpanded(!isAuthorInfoExpanded)}
                            >
                              {isAuthorInfoExpanded ? 'Камтар' : 'Бештар'}
                            </button>
                          </span>
                        )}
                      </p>
                    </div>
                  )
                })()}
              </div>
            </div>
            
            {/* Китобҳои нависанда дар дохили блок */}
            {authorBooks.length > 0 && (
              <div className="author-books-section">
                <div className="author-books-grid">
                  {authorBooks.map((authorBook) => (
                    <Link key={authorBook.id} to={`/book/${authorBook.id}`} className="author-book-card">
                      <div className="author-book-cover">
                        {authorBook.cover && authorBook.cover !== '/api/placeholder/150/200' ? (
                          <img src={authorBook.cover} alt={authorBook.title} />
                        ) : (
                          <div className="author-book-placeholder">
                            <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                            </svg>
                          </div>
                        )}
                      </div>
                      {isMobile && <span className="bdm-mini-title">{authorBook.title}</span>}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {isPlayerOpen && currentTrack && (
        <audio
          ref={audioRef}
          preload="auto"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => { if (audioRef.current?.src) showToast('Аудио бор нашуд. Пайвасти интернетро санҷед.', 'error') }}
        />
      )}

      {isPlayerOpen && currentTrack && isMobile && (
        <MobileAudioPlayer
          audioRef={audioRef}
          book={book}
          track={currentTrack}
          tracks={audioTracks}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          isRepeatOne={isRepeatOne}
          isTrackUnlocked={isTrackUnlocked}
          onToggle={handleTogglePlay}
          onPrev={handlePreviousTrack}
          onNext={() => handleNextTrack()}
          onSkip={(d) => (d < 0 ? handleRewind10() : handleForward10())}
          onSeek={(t) => { if (audioRef.current) { audioRef.current.currentTime = t; setCurrentTime(t) } }}
          onRepeat={handleRepeatOne}
          onClose={handleClosePlayer}
          onSelectTrack={(t) => {
            if (String(t.id) === String(currentTrack.id)) { if (!isPlaying) handleTogglePlay() } else handlePlayTrack(t)
          }}
        />
      )}

      {isPlayerOpen && currentTrack && !isMobile && (
        <div className="media-player">
          <div className="media-player-content">
            <div className="media-player-header">
              <h4 className="media-player-track-title">{currentTrack.title || book.title}</h4>
              <p className="media-player-track-subtitle">{currentTrack.subtitle || book.author || book.narrator}</p>
            </div>
            <div className="media-player-progress-section">
              <div className="media-player-progress-bar">
                <div 
                  className="media-player-progress-fill"
                  style={{ width: `${progressPercentage}%` }}
                ></div>
                <div 
                  className="media-player-progress-scrubber"
                  style={{ left: `${progressPercentage}%` }}
                ></div>
              </div>
              <div className="media-player-time">
                <span>{formatTime(currentTime)}</span>
                <span>{formatDuration(currentTrack.duration)}</span>
              </div>
            </div>
            <div className="media-player-controls">
              <button 
                className="media-player-control-btn skip-backward"
                onClick={handlePreviousTrack}
                title="Треки қаблӣ"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="11 19 2 12 11 5 11 19"></polygon>
                  <polygon points="22 19 13 12 22 5 22 19"></polygon>
                </svg>
              </button>
              <button 
                className="media-player-control-btn rewind-10"
                onClick={handleRewind10}
                title="10 сония ба қафо"
              >
                <img src={replay10Icon} alt="10 сония ба қафо" />
              </button>
              <button 
                className="media-player-play-btn"
                onClick={handleTogglePlay}
                title={isPlaying ? "Ист" : "Плей"}
              >
                {isPlaying ? (
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="6" y="4" width="4" height="16"></rect>
                    <rect x="14" y="4" width="4" height="16"></rect>
                  </svg>
                ) : (
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="5 3 19 12 5 21 5 3"></polygon>
                  </svg>
                )}
              </button>
              <button 
                className="media-player-control-btn forward-10"
                onClick={handleForward10}
                title="10 сония ба пеш"
              >
                <img src={forward10Icon} alt="10 сония ба пеш" />
              </button>
              <button 
                className="media-player-control-btn skip-forward"
                onClick={handleNextTrack}
                title="Треки навбатӣ"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="13 19 22 12 13 5 13 19"></polygon>
                  <polygon points="2 19 11 12 2 5 2 19"></polygon>
                </svg>
              </button>
            </div>
            <div className="media-player-extra-controls">
              <button 
                className={`media-player-control-btn repeat-one ${isRepeatOne ? 'active' : ''}`}
                onClick={handleRepeatOne}
                title={isRepeatOne ? "Repeat one фаъол" : "Repeat one"}
              >
                <img src={repeatOneIcon} alt="Repeat one" />
              </button>
            </div>
            <button 
              className="media-player-close-btn"
              onClick={handleClosePlayer}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>
      )}


      {/* Попапи Share */}
      {showSharePopup && (
        <div className="share-popup-overlay" onClick={handleCloseSharePopup}>
          <div className="share-popup" onClick={(e) => e.stopPropagation()}>
            <div className="share-popup-header">
              <div className="share-popup-app-info">
                <div className="share-popup-app-icon">
                  {book?.cover ? (
                    <img src={book.cover} alt={book.title || 'Китоб'} className="share-popup-book-cover" />
                  ) : (
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                    </svg>
                  )}
                </div>
                <div className="share-popup-app-details">
                  <h3 className="share-popup-app-name">{book?.title || 'Китоб'}</h3>
                  <p className="share-popup-share-text">Поделиться</p>
                </div>
              </div>
              <button className="share-popup-close" onClick={handleCloseSharePopup}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            
            <div className="share-popup-options">
              <button className="share-option" onClick={handleShareX}>
                <div className="share-option-icon share-option-x">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                  </svg>
                </div>
                <span className="share-option-label">X</span>
              </button>
              
              <button className="share-option" onClick={handleShareFacebook}>
                <div className="share-option-icon share-option-facebook">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>
                  </svg>
                </div>
                <span className="share-option-label">Facebook</span>
              </button>
              
              <button className="share-option" onClick={handleShareWhatsApp}>
                <div className="share-option-icon share-option-whatsapp">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"></path>
                  </svg>
                </div>
                <span className="share-option-label">WhatsApp</span>
              </button>
              
              <button className="share-option" onClick={handleShareEmail}>
                <div className="share-option-icon share-option-email">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                    <rect x="2" y="4" width="20" height="16" rx="2"></rect>
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
                  </svg>
                </div>
                <span className="share-option-label">Электронная почта</span>
              </button>
              
              <button className="share-option" onClick={handleShareTelegram}>
                <div className="share-option-icon share-option-telegram">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"></path>
                  </svg>
                </div>
                <span className="share-option-label">Telegram</span>
              </button>
            </div>
            
            <div className="share-popup-url-section">
              <input 
                type="text" 
                className="share-popup-url-input" 
                value={shareUrl || window.location.href} 
                readOnly 
              />
              <button className="share-popup-copy-btn" onClick={handleCopyUrl}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
                Копировать
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Попапи харидани китоб */}
      {showPurchasePopup && (
        <div className="purchase-popup-overlay" onClick={handleClosePurchasePopup}>
          <div className="purchase-popup" onClick={(e) => e.stopPropagation()}>
            <div className="purchase-popup-header">
              <h2 className="purchase-popup-title">Харидани китоб</h2>
              <button className="purchase-popup-close" onClick={handleClosePurchasePopup}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div className="purchase-popup-content">
              {/* Маълумоти китоб */}
              <div className="purchase-book-info">
                <h3 className="purchase-book-title">{book?.title || 'Номи китоб'}</h3>
                <p className="purchase-book-author">{book?.author || 'Муаллиф'}</p>
              </div>

              {/* Маълумоти нарх */}
              {(() => {
                const priceInfo = calculatePrice()
                return (
                  <div className="purchase-price-section">
                    <div className="purchase-price-row">
                      <span className="purchase-price-label">Нархи аслӣ:</span>
                      <span className="purchase-price-value">{priceInfo.original.toFixed(2)} Сомонӣ</span>
                    </div>
                    {priceInfo.discount > 0 && (
                      <div className="purchase-price-row purchase-discount-row">
                        <span className="purchase-price-label">Тахфиф:</span>
                        <span className="purchase-discount-badge">-{priceInfo.discount}% тахфиф</span>
                      </div>
                    )}
                    <div className="purchase-price-row purchase-final-row">
                      <span className="purchase-price-label">Маблағи пардохт:</span>
                      <span className="purchase-final-price">{priceInfo.final.toFixed(2)} Сомонӣ</span>
                    </div>
                  </div>
                )
              })()}

              {/* Роҳҳои пардохт */}
              <div className="purchase-payment-methods">
                <h4 className="purchase-payment-title">Способ оплаты:</h4>
                <div className="purchase-payment-options">
                  <button
                    className={`purchase-payment-option ${selectedPaymentMethod === 'card' ? 'selected' : ''}`}
                    onClick={() => setSelectedPaymentMethod('card')}
                  >
                    <div className="payment-option-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect>
                        <line x1="1" y1="10" x2="23" y2="10"></line>
                      </svg>
                    </div>
                    <div className="payment-option-content">
                      <div className="payment-option-name">Банковская карта</div>
                      <div className="payment-option-description">Национальная карта, Visa, Mastercard ...</div>
                    </div>
                    {selectedPaymentMethod === 'card' && (
                      <div className="payment-option-indicator"></div>
                    )}
                  </button>

                  <button
                    className={`purchase-payment-option ${selectedPaymentMethod === 'dushanbe' ? 'selected' : ''}`}
                    onClick={() => setSelectedPaymentMethod('dushanbe')}
                  >
                    <div className="payment-option-icon">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                        <polyline points="9 22 9 12 15 12 15 22"></polyline>
                      </svg>
                    </div>
                    <div className="payment-option-content">
                      <div className="payment-option-name">Душанбе Сити</div>
                      <div className="payment-option-description">Онлайн пардохт</div>
                    </div>
                    {selectedPaymentMethod === 'dushanbe' && (
                      <div className="payment-option-indicator"></div>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Тугмаҳо */}
            <div className="purchase-popup-actions">
              <button className="purchase-btn-cancel" onClick={handleClosePurchasePopup}>
                Бекор кардан
              </button>
              <button className="purchase-btn-buy" onClick={handleBuy}>
                Харидан
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Попапи тафтиши пардохт */}
      {showPaymentCheckPopup && (
        <div className="payment-check-popup-overlay" onClick={() => setShowPaymentCheckPopup(false)}>
          <div className="payment-check-popup" onClick={(e) => e.stopPropagation()}>
            <div className="payment-check-popup-header">
              <h2 className="payment-check-popup-title">Тафтиши пардохт</h2>
              <button className="payment-check-popup-close" onClick={() => setShowPaymentCheckPopup(false)}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>

            <div className="payment-check-popup-content">
              <h3 className="payment-check-popup-question">Оё шумо нархи китобро пардохт кардед?</h3>
              <p className="payment-check-popup-description">
                Агар шумо нархи китобро пардохт кардед, аммо китоб дастрас нашудааст, лутфан ба мо нависед ва мо ҳамчун имкон дастрасӣ ба версияи пурраи китобро ба шумо медиҳем.
              </p>
            </div>

            <div className="payment-check-popup-actions">
              <button 
                className="payment-check-btn-no" 
                onClick={async () => {
                  try {
                    const currentUserId = getCurrentUserId()
                    if (currentUserId && book?.id) {
                      await removeFromWaitingPurchase(currentUserId, book.id)
                      setShowPaymentCheckPopup(false)
                      showToast('Китоб аз рӯйхати интизории харид нест карда шуд.', 'success')
                    } else {
                      setShowPaymentCheckPopup(false)
                    }
                  } catch (error) {
                    console.error('Хатогии нест кардани китоб:', error)
                    showToast('Нест кардан нашуд. Лутфан баъдтар такрор кунед.', 'error')
                    setShowPaymentCheckPopup(false)
                  }
                }}
              >
                Пардохт накардаам
              </button>
              <button 
                className="payment-check-btn-yes" 
                onClick={async () => {
                  try {
                    // Гирифтани номи корбар
                    let userName = 'Корбар'
                    if (currentUserData) {
                      userName = currentUserData.name || currentUserData.nameUser || currentUserData.email || 'Корбар'
                    } else {
                      const currentUserId = getCurrentUserId()
                      if (currentUserId) {
                        try {
                          const userData = await getUserById(currentUserId)
                          userName = userData?.name || userData?.nameUser || userData?.email || 'Корбар'
                        } catch (err) {
                          console.error('Хатогии гирифтани маълумоти корбар:', err)
                        }
                      }
                    }
                    
                    // Гирифтани номи китоб
                    const bookTitle = book?.title || 'Китоб'
                    
                    // Гирифтани усули пардохт
                    const paymentMethod = currentPaymentMethod || 'Банковская карта'
                    
                    // Таҳия кардани матни махсус барои телеграм
                    const telegramMessage = encodeURIComponent(
                      `Салом! Ман "${userName}" маблағи китоби "${bookTitle}"-ро тавассути "${paymentMethod}" пардохт кардам ва мехоҳам ба он дастрасӣ пайдо кунам. Лутфан дастрасиро фаъол кунед.`
                    )
                    
                    const telegramUrl = `https://t.me/shahriyor_yunusov?text=${telegramMessage}`
                    
                    // Кушодани телеграм дар табаи нав
                    window.open(telegramUrl, '_blank')
                    
                    setShowPaymentCheckPopup(false)
                  } catch (error) {
                    console.error('Хатогии кушодани телеграм:', error)
                    showToast('Телеграм кушода нашуд. Лутфан баъдтар такрор кунед.', 'error')
                  }
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
                Пардохт кардаам
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default BookDetail


