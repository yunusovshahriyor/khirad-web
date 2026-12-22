import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import '../styles/BookDetail.css'
import '../styles/BookDetailMobile.css'
import '../styles/BookDetailDesktop.css'
import { getBookById, getAllBooks, incrementBookFavorite, decrementBookFavorite, incrementBookBookmark, decrementBookBookmark } from '../firebase/services/booksService'
import { bookTitle, setTitle } from '../lib/pageTitle'
import { addToFavorites, removeFromFavorites, addToBookmarks, removeFromBookmarks, getUserById, removeFromWaitingPurchase, userHasBookAccess, getPendingBookRequest } from '../firebase/services/usersService'
import { isFreeBook as isBookFree, getPriceInfo } from '../lib/pricing'
import '../styles/Legal.css'
import { getAuthorByName } from '../firebase/services/authorsService'
import useIsMobile from '../hooks/useIsMobile'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import SignInSheet, { Toast } from '../components/SignInSheet'
import { readSavedPosition } from '../components/MobileAudioPlayer'
import { pullCloudAudio } from '../lib/readingProgress'
import { openTelegram as openTelegramApp } from '../lib/telegram'
import TelegramFallback from '../components/TelegramFallback'
import { cardPaymentEnabled, startCardPayment } from '../lib/payments'
import { useAudioPlayer } from '../audio/AudioPlayerProvider'
import { Cover, bookCategories } from './MobileHome'
import BookComments from '../components/BookComments'

const BOT_USERNAME = 'khirad_auth_bot'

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
  const [tracksOpen, setTracksOpen] = useState(false)
  // Плеери умумии сайт: аудио ҳангоми гузаштан ба саҳифаҳои дигар қатъ намешавад
  const player = useAudioPlayer()
  const isThisBookPlaying = player.book && String(player.book.id) === String(id)
  const currentTrack = isThisBookPlaying ? player.track : null
  const isPlaying = !!(isThisBookPlaying && player.isPlaying)
  const [purchasedTracks, setPurchasedTracks] = useState([])
  const [isFavorite, setIsFavorite] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [userId, setUserId] = useState(null)
  const [showSharePopup, setShowSharePopup] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [showPurchasePopup, setShowPurchasePopup] = useState(false)
  // Дархости хариде, ки бот сохтааст ва админ ҳанӯз тасдиқ накардааст
  const [pendingRequest, setPendingRequest] = useState(null)
  const [showPaymentCheckPopup, setShowPaymentCheckPopup] = useState(false)
  const [currentUserData, setCurrentUserData] = useState(null)
  const [currentPaymentMethod, setCurrentPaymentMethod] = useState('')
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

  // Мавқеи гӯш кардан аз ҳисоб (агар дар барномаи Android ё дастгоҳи дигар навтар бошад)
  const [, setAudioSyncTick] = useState(0)
  const [tgFallback, setTgFallback] = useState(null)
  const [cardBusy, setCardBusy] = useState(false) // ЮKassa: саҳифаи пардохт кушода мешавад
  useEffect(() => {
    if (!userId || !id) return
    let cancelled = false
    pullCloudAudio(userId, id).then((changed) => {
      if (changed && !cancelled) setAudioSyncTick((n) => n + 1)
    })
    return () => { cancelled = true }
  }, [userId, id])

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
        setTitle(bookTitle(bookData))
        setError(null)
        
        // Санҷидани favorite, bookmark ва books_waiting_purchase
        const currentUserId = getCurrentUserId()
        if (currentUserId && id) {
          try {
            const userData = await getUserById(currentUserId)
            if (userData) {
              const favoriteBooks = userData.favoriteBooks || []
              const bookmarks = userData.bookmarks || []
              const hasAccess = userHasBookAccess(userData, id)
              setCurrentUserData(userData)
              
              setIsFavorite(favoriteBooks.includes(id))
              setIsBookmarked(bookmarks.includes(id))
              
              // Китоб харида шудааст ё корбар обунаи фаъол дорад
              if (hasAccess) {
                setPurchasedTracks(prev => prev.includes(id) ? prev : [...prev, id])
              } else {
                getPendingBookRequest(currentUserId, id).then(setPendingRequest)
              }
              
              // Тафтиш кардани оё китоб дар books_waiting_purchase мавҷуд аст
              const booksWaitingPurchase = userData.books_waiting_purchase || []
              const waitingPurchaseItem = booksWaitingPurchase.find(
                item => (typeof item === 'string' ? item === id : item.bookId === id)
              )
              
              if (waitingPurchaseItem && hasAccess) {
                // Дастрасӣ аллакай дода шуд — дархости интизориро тоза мекунем
                removeFromWaitingPurchase(currentUserId, id).catch(() => undefined)
              } else if (waitingPurchaseItem) {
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
          // Категория метавонад матн ё рӯйхат бошад — ҳар ду ҳолатро муқоиса мекунем
          const myCats = new Set(bookCategories(bookData || {}))
          const similar = allBooks
            .filter(b => b.id !== id && bookCategories(b).some((c) => myCats.has(c)))
            .sort((a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0))
            .slice(0, 16)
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

  useEffect(() => {
    if (book?.id && purchasedTracks.includes(book.id)) player.updateSession(book.id, { purchased: true })
  }, [purchasedTracks, book?.id, player.updateSession])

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
        <div className="bdd bdd-loading" aria-busy="true" aria-label="Китоб бор мешавад">
          <div className="bdd-crumbs"><span className="bdd-sk" style={{ width: 52 }} /><span className="bdd-sk" style={{ width: 110 }} /><span className="bdd-sk" style={{ width: 160 }} /></div>
          <section className="bdd-top">
            <div className="bdd-art">
              <div className="bdd-art-bg bdd-sk-bg" />
              <div className="bdd-cv bdd-main-cv bdd-sk-cv"><span className="bdd-sk-book" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} />)}</span></div>
              <div className="bdd-fmt"><span className="bdd-sk" style={{ width: 70, height: 30, borderRadius: 999 }} /><span className="bdd-sk" style={{ width: 150, height: 30, borderRadius: 999 }} /></div>
            </div>
            <div className="bdd-main">
              <span className="bdd-sk" style={{ width: '72%', height: 42, borderRadius: 12 }} />
              <span className="bdd-sk" style={{ width: '38%', height: 42, borderRadius: 12, marginTop: 10 }} />
              <span className="bdd-sk" style={{ width: 150, height: 16, marginTop: 14 }} />
              <div className="bdd-sk bdd-sk-facts" />
              {[100, 97, 99, 94, 60].map((w, i) => <span key={i} className="bdd-sk" style={{ width: `${w}%`, height: 14, marginTop: i ? 14 : 0 }} />)}
              <div style={{ display: 'flex', gap: 6, marginTop: 22 }}><span className="bdd-sk" style={{ width: 110, height: 28, borderRadius: 999 }} /><span className="bdd-sk" style={{ width: 160, height: 28, borderRadius: 999 }} /></div>
            </div>
            <aside className="bdd-buy">
              <span className="bdd-sk" style={{ width: 90, height: 38, borderRadius: 10 }} />
              <span className="bdd-sk" style={{ width: '70%', height: 13 }} />
              <span className="bdd-sk" style={{ height: 46, borderRadius: 13, marginTop: 6 }} />
              <span className="bdd-sk" style={{ height: 42, borderRadius: 13 }} />
              <span className="bdd-sk" style={{ height: 42, borderRadius: 13 }} />
              <span className="bdd-sk" style={{ width: '60%', height: 12, margin: '6px auto 0' }} />
            </aside>
          </section>
          <p className="bdd-loading-note"><span className="bdd-dots"><i /><i /><i /></span>Китоб аз рафи китобхона гирифта мешавад…</p>
        </div>
      </div>
    )
  }

  if (error && !isMobile) {
    return (
      <div className="book-detail-page">
        <div className="bdd bdd-error">
          <span className="bdd-err-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" /></svg></span>
          <h1>Китоб ёфт нашуд</h1>
          <p>{error === 'Китоб ёфт нашуд' ? 'Шояд пайванд нодуруст аст ё китоб аз китобхона гирифта шудааст.' : error}</p>
          <div>
            <button type="button" className="bdd-btn" onClick={() => window.location.reload()}>Аз нав кӯшиш кардан</button>
            <button type="button" className="bdd-btn ghost" onClick={() => navigate('/books')}>Ба ҳамаи китобҳо</button>
          </div>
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
            isBookPurchased = userHasBookAccess(userData, book.id)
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
    const isFree = isBookFree(book)
    if (track.locked && !isBookPurchased && !isFree) {
      showToast('Ин боб пас аз харидани китоб дастрас мешавад')
      handleBuyClick()
      return false
    }

    player.playTrack(book, audioTracks, track, { purchased: isBookPurchased })
  }


  const isTrackUnlocked = (track) =>
    !track?.locked || purchasedTracks.includes(book?.id) || isBookFree(book)

  // Кушодани попапи харид
  const handleBuyClick = () => {
    setShowPurchasePopup(true)
  }

  // Пӯшидани попапи харид
  const handleClosePurchasePopup = () => {
    setShowPurchasePopup(false)
  }

  // Пардохт бо корт (ЮKassa): корбар ба саҳифаи пардохт меравад ва баъд ба /payment бармегардад
  const handleCardPay = async () => {
    if (!getCurrentUserId()) {
      setShowPurchasePopup(false)
      setSignInPrompt({ icon: 'cart', title: 'Барои харид ворид шавед', text: 'Китобҳои харидашуда ба ҳисоби шумо пайваст мешаванд, то дар ҳама дастгоҳҳо дастрас бошанд.' })
      return
    }
    if (!book?.id || cardBusy) return
    setCardBusy(true)
    try {
      await startCardPayment({ kind: 'book', bookId: book.id })
    } catch (err) {
      setCardBusy(false)
      if (err.data?.already) { setShowPurchasePopup(false); window.location.reload(); return }
      showToast(err.message || 'Саҳифаи пардохт кушода нашуд.', 'error')
    }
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

      // Маблағи воқеии пардохт — бот нархро худаш аз база мехонад (бо тахфиф)
      if (!(getPriceInfo(book).final > 0)) {
        setShowPurchasePopup(false)
        return
      }

      // Мисли барномаи Android: боти Хирад реквизитҳоро мефиристад, пас аз «✅ Ман пардохт кардам»
      // дархост ба панели админ меравад ва пас аз тасдиқ китоб дар сайт ва барнома кушода мешавад.
      // Telegram start-payload: book<N>_<bookId><uid>, на зиёда аз 64 аломат.
      const payload = `book${book.id.length}_${book.id}${currentUserId}`
      if (payload.length <= 64 && /^[A-Za-z0-9_-]+$/.test(payload)) {
        openTelegramApp(BOT_USERNAME, { start: payload }, () => setTgFallback(payload))
        showToast('Telegram кушода мешавад — дар бот «Start»-ро пахш кунед ва маълумоти пардохтро гиред.', 'success')
      } else {
        // ID-и хеле дароз (ба бот намеғунҷад) — мисли пештар бо админ
        const userName = currentUserData?.nameUser || currentUserData?.name || 'Корбар'
        openTelegram(`Салом! Ман ${userName} ҳастам. Ман мехоҳам китоби "${book.title}" (${getPriceInfo(book).final} смн) -ро харидорӣ кунам. Чӣ тавр онро пардохт карда метавонам?`)
        showToast('Telegram кушода шуд — паёмро фиристед, маъмур тарзи пардохтро мегӯяд.', 'success')
      }
      setShowPurchasePopup(false)
    } catch (error) {
      console.error('Хатогии кушодани боти харид:', error)
      showToast('Боти харид кушода нашуд. Лутфан баъдтар такрор кунед.', 'error')
    }
  }

  // Telegram-и маъмур бо паёми тайёр (ҳамон ҳисоб, ки барномаи Android истифода мебарад)
  const openTelegram = (message) => {
    openTelegramApp('shahriyor_yunusov', { text: message })
  }

  // Ҳисоб кардани нархи ниҳоӣ бо тахфифи воқеӣ аз база
  const calculatePrice = () => getPriceInfo(book)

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

  // Тафтиш: оё description бештар аз 5 сатр дорад ё не (ё ба таври визуалӣ аз 5 сатри матн зиёд бошад)
  const descriptionText = book?.description || ''
  const descriptionLines = descriptionText
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
  const approximateCharsPerLine = 80
  const shouldShowDescriptionToggle =
    descriptionLines.length > 5 ||
    descriptionText.length > 5 * approximateCharsPerLine

  const bookPrice = getPriceInfo(book).final
  const isFreeBook = isBookFree(book)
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

  // Давомнокии аудиокитоб аз худи бобҳо ҳисоб мешавад (майдони дастии duration метавонад кӯҳна бошад)
  const tracksDuration = (() => {
    const list = Array.isArray(book?.audioTracks) ? book.audioTracks : []
    if (!list.length) return null
    let total = 0
    for (const t of list) {
      const parts = String(t?.duration || '').trim().split(':').map(Number)
      const sec = parts.length < 2 || parts.some((n) => !Number.isFinite(n)) ? 0 : parts.reduce((acc, n) => acc * 60 + n, 0)
      if (sec <= 0) return null // агар як боб вақт надошта бошад (ё «00:00») — ба майдони дастӣ бармегардем
      total += sec
    }
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    return h ? `${h} соат ${m} дақиқа` : `${m} дақиқа`
  })()
  const shownDuration = (isAudioBook && tracksDuration) || book?.duration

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
        {isAudioBook && shownDuration ? (
          <div className="bdm-stat">
            <strong className="bdm-duration">{renderDuration(shownDuration)}</strong>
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
        if (!canOpen) buttons.push({ key: 'buy', label: pendingRequest ? 'Интизори тасдиқ' : (
          <span className="bdm-buy-label"><b>Харидан</b><small>{bookPrice} смн</small></span>
        ), onClick: handleBuyClick, buy: true })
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

  const commentsSection = (
    <BookComments
      bookId={id}
      showToast={showToast}
      onNeedSignIn={(title) => setSignInPrompt({ icon: 'user', title, text: 'Ворид шавед, то шарҳ нависед, ба шарҳҳо ҷавоб диҳед ва онҳоро баҳо диҳед.' })}
    />
  )

  const similarSection = similarBooks.length > 0 && (isMobile ? (
    <section className="bdm-abt bdm-sim">
      <h2 className="bdm-abt-heading">Дигар китобҳои ин категория</h2>
      <div className="bdm-abt-books">
        {similarBooks.map((similarBook) => (
          <Link key={similarBook.id} to={`/book/${similarBook.id}`} className="bdm-abt-book">
            <Cover book={similarBook} />
            <span className="bdm-mini-title">{similarBook.title}</span>
          </Link>
        ))}
      </div>
    </section>
  ) : (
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
      ))

  // ── Саҳифаи китоб барои компютер («китобхонаи гарм»); версияи мобилӣ — mobileHero ──
  const deadCover = (url) => !url || String(url).startsWith('/api/placeholder') || String(url).includes('firebasestorage.googleapis.com')
  const dCover = (b, className = '') => (
    <div className={`bdd-cv ${className}`}>
      {!deadCover(b?.cover)
        ? <img src={b.cover} alt={b.title || ''} loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
        : null}
      <span className="bdd-cv-ph">{String(b?.title || '?').slice(0, 1)}</span>
    </div>
  )
  const DIcon = {
    read: <svg viewBox="0 0 24 24"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" /></svg>,
    head: <svg viewBox="0 0 24 24"><path d="M3 14v-2a9 9 0 0 1 18 0v2" /><path d="M21 15a2 2 0 0 1-2 2h-1v-6h1a2 2 0 0 1 2 2zM3 15a2 2 0 0 0 2 2h1v-6H5a2 2 0 0 0-2 2z" /></svg>,
    bag: <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>,
    play: <svg viewBox="0 0 24 24" className="fill"><path d="M8 5v14l11-7z" /></svg>,
    pause: <svg viewBox="0 0 24 24" className="fill"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>,
    lock: <svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>,
    heart: <svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l8.8 8.8 8.8-8.8a5.5 5.5 0 0 0 0-7.8z" /></svg>,
    mark: <svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>,
    share: <svg viewBox="0 0 24 24"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>,
    shield: <svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>,
    device: <svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg>,
    check: <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>,
    star: <svg viewBox="0 0 24 24" className="fill"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
  }
  const desktopPage = !isMobile && (() => {
    const cats = bookCategories(book)
    const coverFirst = (list) => [...list].sort((x, y) => deadCover(x.cover) - deadCover(y.cover))
    const realTracks = Array.isArray(book.audioTracks) ? book.audioTracks : []
    const price = getPriceInfo(book)
    const pages = book.pages || book.pageCount
    const authorName = author?.name || book.author || ''
    const authorImage = author ? (author.image || author.imageUrl || '') : ''
    const authorInfo = String(author?.info || author?.bio || '').trim()
    const initials = authorName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
    const facts = [
      Number(book.rating) > 0 && { v: <>{DIcon.star}{Number(book.rating).toFixed(1)}</>, l: 'баҳо' },
      isAudioBook && shownDuration && { v: renderDuration(shownDuration), l: 'давомнокӣ' },
      realTracks.length > 0 && { v: realTracks.length, l: 'боб' },
      pages && { v: pages, l: 'саҳифа' },
      { v: Number(book.reads) || 0, l: 'мутолиа' },
      (book.year || book.publishedYear) && { v: book.year || book.publishedYear, l: 'соли табъ' }
    ].filter(Boolean).slice(0, 4)
    const primary = !canOpen
      ? { label: pendingRequest ? 'Интизори тасдиқ' : 'Харидан', icon: DIcon.bag, onClick: handleBuyClick }
      : isAudioBook && realTracks.length
        ? { label: 'Гӯш кардан', icon: DIcon.head, onClick: handleMobileListen }
        : { label: 'Хондан', icon: DIcon.read, onClick: handleMobileRead }
    const secondary = []
    if (!canOpen && hasPdf) secondary.push({ key: 'demo', label: 'Хондани порча ройгон', short: 'Порчаи ройгон', icon: DIcon.read, onClick: handleMobileRead })
    if (canOpen && isAudioBook && realTracks.length && hasPdf) secondary.push({ key: 'read', label: 'Хондан', icon: DIcon.read, onClick: handleMobileRead })
    if (!canOpen && isAudioBook && realTracks.length) secondary.push({ key: 'listen', label: 'Гӯш кардани боби аввал', short: 'Боби аввал', icon: DIcon.head, onClick: handleMobileListen })

    return (
      <div className="bdd">
        <nav className="bdd-crumbs" aria-label="Роҳ">
          <Link to="/">Асосӣ</Link><span>›</span>
          {cats[0] && <><Link to={`/books?category=${encodeURIComponent(cats[0])}`}>{cats[0]}</Link><span>›</span></>}
          <b>{book.title}</b>
        </nav>

        <section className="bdd-top">
          <div className="bdd-art">
            <div className="bdd-art-bg">
              {!deadCover(book.cover) && <img className="bdd-art-blur" src={book.cover} alt="" aria-hidden="true" />}
            </div>
            {dCover(book, 'bdd-main-cv')}
            <div className="bdd-fmt">
              {(hasPdf || !isAudioBook) && <span>{DIcon.read} Матн</span>}
              {isAudioBook && <span>{DIcon.head} Аудио{shownDuration ? ` · ${shownDuration}` : ''}</span>}
            </div>
          </div>

          <div className="bdd-main">
            <h1 className={`bdd-h ${String(book.title || '').length > 34 ? 'long' : ''}`}>{book.title}</h1>
            <p className="bdd-a">
              {book.author ? <Link to={`/books?author=${encodeURIComponent(book.author)}`}>{book.author}</Link> : 'Муаллиф номаълум'}
              {(book.narrator || book.voiceRecorder) && <span> · Сапти овоз: {book.narrator || book.voiceRecorder}</span>}
            </p>
            <div className="bdd-facts">
              {facts.map((f, i) => <div key={i}><b>{f.v}</b><small>{f.l}</small></div>)}
            </div>
            {book.description && (
              <div className="bdd-desc-wrap">
                <p className={`bdd-desc ${isDescriptionExpanded ? 'open' : ''}`}>{book.description}</p>
                {shouldShowDescriptionToggle && (
                  <button type="button" className="bdd-link" onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}>
                    {isDescriptionExpanded ? 'Камтар' : 'Бештар хондан'}
                  </button>
                )}
              </div>
            )}
            {(book.publisher || cats.length > 0) && (
              <div className="bdd-tags">
                {cats.map((c) => <Link key={c} to={`/books?category=${encodeURIComponent(c)}`}>{c}</Link>)}
                {book.publisher && <span>Ношир: {book.publisher}</span>}
              </div>
            )}
          </div>

          <aside className="bdd-buy">
            {canOpen ? (
              <div className="bdd-owned">{DIcon.check} {isFreeBook ? 'Китоби ройгон' : 'Дар ҳисоби шумо'}</div>
            ) : (
              <div className="bdd-price">
                {price.onSale && <s>{price.original}</s>}
                <b>{price.final}</b><span>смн</span>
                {price.onSale && price.discount > 0 && <em>−{price.discount}%</em>}
              </div>
            )}
            <p className="bdd-buy-s">
              {canOpen ? 'Китоб барои шумо пурра кушода аст' : `${isAudioBook && hasPdf ? 'Матн ва аудио' : isAudioBook ? 'Аудиокитоб' : 'Китоб'} — абадӣ дар ҳисоби шумо`}
            </p>
            <button type="button" className="bdd-btn" onClick={primary.onClick}>{primary.icon} {primary.label}</button>
            {secondary.length > 0 && (
              <div className={`bdd-sec n${secondary.length}`}>
                {secondary.map((s) => (
                  <button key={s.key} type="button" className="bdd-btn ghost" onClick={s.onClick} title={s.label}>{s.icon} {secondary.length > 1 && s.short ? s.short : s.label}</button>
                ))}
              </div>
            )}
            {!canOpen && (
              <Link to="/subscription" className="bdd-subrow">
                <span>ё <b>бо обуна</b> — ҳамаи китобҳо</span>
                <i aria-hidden="true">→</i>
              </Link>
            )}
            <p className="bdd-buy-l">{DIcon.shield}{canOpen ? 'Дар сайт ва барномаи Android' : 'Корт, СБП ё Telegram · сайт ва Android'}</p>
            <div className="bdd-ic">
              <button type="button" className={isFavorite ? 'on' : ''} onClick={handleFavorite} title={isFavorite ? 'Аз писандидаҳо нест кардан' : 'Ба писандидаҳо'}>
                {DIcon.heart}<span>{isFavorite ? 'Писандида' : 'Писандидан'}</span>
              </button>
              <button type="button" className={isBookmarked ? 'on' : ''} onClick={handleBookmark} title={isBookmarked ? 'Аз нигоҳдоштаҳо нест кардан' : 'Нигоҳ доштан'}>
                {DIcon.mark}<span>{isBookmarked ? 'Нигоҳдошта' : 'Нигоҳ доштан'}</span>
              </button>
              <button type="button" onClick={handleShare} title="Фиристодан">{DIcon.share}<span>Фиристодан</span></button>
            </div>
          </aside>
        </section>

        {isAudioBook && realTracks.length > 0 && (() => {
          const openCount = realTracks.filter(isTrackUnlocked).length
          const lockedCount = realTracks.length - openCount
          const firstLocked = realTracks.findIndex((t) => !isTrackUnlocked(t))
          const curIdx = currentTrack ? realTracks.findIndex((t) => String(t.id) === String(currentTrack.id)) : -1
          const LIMIT = 8
          const showAll = tracksOpen || realTracks.length <= LIMIT + 2 || curIdx >= LIMIT
          const list = showAll ? realTracks : realTracks.slice(0, LIMIT)
          const pct = player.duration > 0 ? Math.min(100, (player.currentTime / player.duration) * 100) : 0
          const mainTrack = curIdx >= 0 ? realTracks[curIdx] : realTracks.find(isTrackUnlocked)
          return (
            <section className="bdd-block bdd-ch">
              <aside className="bdd-ch-side">
                <span className={`bdd-ch-ic ${isPlaying ? 'on' : ''}`}>{DIcon.head}<i /><i /></span>
                <span className="bdd-eyebrow">Аудиокитоб</span>
                <h2>Бобҳо</h2>
                <p className="bdd-ch-sum">{realTracks.length} боб{shownDuration ? ` · ${shownDuration}` : ''}</p>
                {book.narrator && <p className="bdd-ch-nar">Бо овози <b>{book.narrator}</b></p>}
                {lockedCount > 0 && openCount > 0 && <span className="bdd-ch-free">{DIcon.check} {openCount} боб ройгон</span>}
                {mainTrack && (
                  <button type="button" className="bdd-btn" onClick={() => handlePlayTrack(mainTrack)}>
                    {isPlaying ? DIcon.pause : DIcon.play}
                    {isPlaying ? 'Таваққуф' : curIdx >= 0 ? 'Идома додан' : 'Гӯш кардан'}
                  </button>
                )}
                {lockedCount > 0 && !canOpen && (
                  <div className="bdd-ch-lock">
                    <p>{lockedCount} боби дигар пас аз харид кушода мешаванд</p>
                    <button type="button" className="bdd-link" onClick={primary.onClick}>{primary.label}{price?.final ? ` · ${price.final} смн` : ''} →</button>
                  </div>
                )}
              </aside>
              <div className="bdd-ch-list">
                <ol>
                  {list.map((track, i) => {
                    const isCur = i === curIdx
                    const playingNow = isCur && isPlaying
                    const unlocked = isTrackUnlocked(track)
                    return (
                      <li key={track.id ?? i}>
                        {i === firstLocked && openCount > 0 && <div className="bdd-ch-div">{DIcon.lock}<span>Пас аз харид · {lockedCount} боб</span></div>}
                        <button type="button" className={`bdd-row2 ${isCur ? 'cur' : ''} ${playingNow ? 'playing' : ''} ${unlocked ? '' : 'locked'}`}
                          onClick={() => handlePlayTrack(track)} title={unlocked ? (playingNow ? 'Таваққуф' : 'Гӯш кардан') : 'Пас аз харид дастрас мешавад'}>
                          <span className="bdd-r-n">
                            <em>{String(i + 1).padStart(2, '0')}</em>
                            <span className="bdd-r-ic">{!unlocked ? DIcon.lock : playingNow ? <i className="bdd-eq"><u /><u /><u /></i> : DIcon.play}</span>
                          </span>
                          <span className="bdd-r-t"><b>{track.title || `Боби ${i + 1}`}</b>{track.subtitle && <small>{track.subtitle}</small>}</span>
                          <span className="bdd-r-d">{track.duration}</span>
                          {isCur && <span className="bdd-r-pr" style={{ width: `${pct}%` }} />}
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {!showAll && (
                  <button type="button" className="bdd-ch-more" onClick={() => setTracksOpen(true)}>
                    Ҳамаи {realTracks.length} бобро нишон додан <span>+{realTracks.length - LIMIT}</span>
                  </button>
                )}
              </div>
            </section>
          )
        })()}

        {author && (
          <section className="bdd-block">
            <div className="bdd-author">
              <Link to={`/books?author=${encodeURIComponent(authorName)}`} className="bdd-ava">
                <span>{initials}</span>
                {authorImage && !deadCover(authorImage) && <img src={authorImage} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
              </Link>
              <div className="bdd-author-b">
                <span className="bdd-eyebrow">Муаллиф</span>
                <h3><Link to={`/books?author=${encodeURIComponent(authorName)}`}>{authorName}</Link></h3>
                <small>{authorBooks.length + 1} китоб дар Хирад</small>
                {authorInfo && (
                  <>
                    <p className={`bdd-author-info ${isAuthorInfoExpanded ? 'open' : ''}`}>{authorInfo}</p>
                    {authorInfo.length > 320 && (
                      <button type="button" className="bdd-link" onClick={() => setIsAuthorInfoExpanded(!isAuthorInfoExpanded)}>
                        {isAuthorInfoExpanded ? 'Камтар' : 'Бештар хондан'}
                      </button>
                    )}
                  </>
                )}
              </div>
              {authorBooks.length > 0 && (
                <div className="bdd-author-books">
                  {coverFirst(authorBooks).slice(0, 4).map((b) => (
                    <Link key={b.id} to={`/book/${b.id}`} title={b.title}>{dCover(b)}</Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {similarBooks.length > 0 && (
          <section className="bdd-block">
            <div className="bdd-sh"><div><span className="bdd-eyebrow">{cats[0] || 'Тавсия'}</span><h2>Агар ин китоб маъқул шуд</h2></div>
              {cats[0] && <Link to={`/books?category=${encodeURIComponent(cats[0])}`} className="bdd-more">Ҳама →</Link>}</div>
            <div className="bdd-row">
              {coverFirst(similarBooks).slice(0, 12).map((b) => (
                <Link key={b.id} to={`/book/${b.id}`} className="bdd-card">
                  {dCover(b)}
                  <h4>{b.title}</h4>
                  {b.author && <p>{b.author}</p>}
                  <span className={`bdd-pr ${isBookFree(b) ? 'free' : ''}`}>{isBookFree(b) ? 'Ройгон' : `${getPriceInfo(b).final} смн`}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="bdd-block bdd-comments">{commentsSection}</section>
      </div>
    )
  })()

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
      {desktopPage}

      {isMobile && (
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
                  <span className="book-meta-value">
                    {(() => {
                      const p = getPriceInfo(book)
                      if (isBookFree(book)) return 'Ройгон'
                      return p.onSale ? <><s style={{ opacity: 0.55, marginRight: 6 }}>{p.original}</s>{p.final} сомонӣ</> : `${p.final} сомонӣ`
                    })()}
                  </span>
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

      )}

      {/* Блоки нависанда — телефон */}
      {author && isMobile && (!isAudioBook || activeTab === 'info') && (() => {
        const authorName = author.name || book?.author || ''
        const authorImage = author.image || author.imageUrl || ''
        const authorInfo = String(author.info || author.bio || '').trim()
        const total = authorBooks.length + 1
        const audioCount = [book, ...authorBooks].filter((b) => b?.narrator || b?.audioTracks?.length > 0 || b?.type === 'audio').length
        const initials = authorName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
        return (
          <section className="bdm-abt">
            <h2 className="bdm-abt-heading">Дар бораи муаллиф</h2>
            <div className="bdm-abt-card">
              <Link to={`/books?author=${encodeURIComponent(authorName)}`} className="bdm-abt-head">
                <span className="bdm-abt-avatar">
                  <span className="bdm-abt-initials">{initials}</span>
                  {authorImage && (
                    <img src={authorImage} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />
                  )}
                </span>
                <span className="bdm-abt-id">
                  <span className="bdm-abt-name">{authorName}</span>
                  <span className="bdm-abt-stats">
                    {total} китоб{audioCount > 0 ? ` · ${audioCount} аудио` : ''}
                  </span>
                </span>
                <span className="bdm-abt-go" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                </span>
              </Link>

              {authorInfo && (
                <div className="bdm-abt-bio-wrap">
                  <p className={`bdm-abt-bio ${isAuthorInfoExpanded ? 'expanded' : ''}`}>{authorInfo}</p>
                  {authorInfo.length > 160 && (
                    <button
                      type="button"
                      className="bdm-abt-more"
                      onClick={() => setIsAuthorInfoExpanded(!isAuthorInfoExpanded)}
                    >
                      {isAuthorInfoExpanded ? 'Камтар' : 'Бештар хондан'}
                    </button>
                  )}
                </div>
              )}

              {authorBooks.length > 0 && (
                <>
                  <div className="bdm-abt-sub">
                    <span>Дигар китобҳои муаллиф</span>
                    <Link to={`/books?author=${encodeURIComponent(authorName)}`}>Ҳама</Link>
                  </div>
                  <div className="bdm-abt-books">
                    {authorBooks.map((authorBook) => (
                      <Link key={authorBook.id} to={`/book/${authorBook.id}`} className="bdm-abt-book">
                        <Cover book={authorBook} />
                        <span className="bdm-mini-title">{authorBook.title}</span>
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>
        )
      })()}

      {/* Телефон: дигар китобҳои категория пас аз муаллиф; дар китобҳои аудиоӣ — танҳо дар «Маълумот» */}
      {isMobile && (!isAudioBook || activeTab === 'info') && similarSection}
      {isMobile && (!isAudioBook || activeTab === 'info') && commentsSection}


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

            {(() => {
              const priceInfo = calculatePrice()
              const smn = (n) => `${Number.isInteger(n) ? n : n.toFixed(2)} смн`
              const card = cardPaymentEnabled()
              return (
                <div className="pp">
                  {/* Китоб ва нарх */}
                  <div className="pp-book">
                    {book?.cover && <img className="pp-cover" src={book.cover} alt="" />}
                    <div className="pp-book-text">
                      <h3>{book?.title || 'Номи китоб'}</h3>
                      {book?.author && <p>{book.author}</p>}
                      <div className="pp-price">
                        <b>{smn(priceInfo.final)}</b>
                        {priceInfo.discount > 0 && (
                          <>
                            <s>{smn(priceInfo.original)}</s>
                            <span className="pp-badge">−{priceInfo.discount}%</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {pendingRequest && (
                    <div className="purchase-pending">
                      <b>Дархости шумо интизори тасдиқ аст</b>
                      <span>
                        Пардохти шумо{pendingRequest.requestedAt ? ` аз ${pendingRequest.requestedAt.toLocaleDateString('ru-RU')}` : ''} санҷида мешавад.
                        Пас аз тасдиқ китоб худ кушода мешавад ва бот ба шумо хабар медиҳад.
                      </span>
                    </div>
                  )}

                  {/* Пардохт бо корт */}
                  {card && (
                    <button type="button" className="pp-primary" onClick={handleCardPay} disabled={cardBusy}>
                      {cardBusy ? <span className="pp-spin" aria-hidden="true" /> : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></svg>
                      )}
                      <span>{cardBusy ? 'Кушода мешавад…' : 'Пардохт бо корт'}</span>
                    </button>
                  )}
                  {card && <p className="pp-methods">МИР · Visa · Mastercard · СБП — дар рубл бо қурби имрӯзаи ЦБ РФ</p>}

                  {card && <div className="pp-or"><span>ё</span></div>}

                  {/* Пардохт бо сомонӣ тавассути боти Telegram */}
                  <button type="button" className={card ? 'pp-option' : 'pp-primary'} onClick={handleBuy}>
                    {card ? (
                      <>
                        <span className="pp-option-icon tg" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.6 4.2 2.9 11.4c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.3-1.5zM8.3 14.1l9.4-5.9c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.3-2-4.5z" /></svg>
                        </span>
                        <span className="pp-option-text">
                          <b>{pendingRequest ? 'Боз ба боти Telegram' : 'Бо сомонӣ тавассути Telegram'}</b>
                          <span>Душанбе Сити, Алиф, Т-Банк, Сбербанк</span>
                        </span>
                        <span className="pp-option-arrow" aria-hidden="true">›</span>
                      </>
                    ) : (
                      <span>{pendingRequest ? 'Боз ба бот' : 'Идома дар Telegram'}</span>
                    )}
                  </button>

                  <details className="pp-how">
                    <summary>Пардохт тавассути Telegram чӣ тавр мегузарад?</summary>
                    <ol>
                      <li>Боти <b>Хирад</b> кушода мешавад — «Start»-ро пахш кунед.</li>
                      <li>Бот маълумоти пардохтро мефиристад.</li>
                      <li>Пас аз пардохт «✅ Ман пардохт кардам»-ро пахш кунед.</li>
                      <li>Пас аз тасдиқ китоб дар сайт ва барнома худ кушода мешавад.</li>
                    </ol>
                  </details>

                  {/* Обуна ҳамчун роҳи дигар */}
                  <button
                    type="button"
                    className="pp-option pp-sub"
                    onClick={() => { handleClosePurchasePopup(); navigate('/subscription') }}
                  >
                    <span className="pp-option-icon sub" aria-hidden="true">★</span>
                    <span className="pp-option-text">
                      <b>Ё обуна шавед</b>
                      <span>Ҳамаи китобҳои пулакӣ — аз 29 смн дар як моҳ</span>
                    </span>
                    <span className="pp-option-arrow" aria-hidden="true">›</span>
                  </button>

                  <p className="pp-legal">
                    Бо идома додани харид шумо шартҳои <Link to="/oferta" onClick={handleClosePurchasePopup}>оферта</Link>-ро қабул мекунед.
                  </p>
                </div>
              )
            })()}
          </div>
        </div>
      )}

      {/* Попапи тафтиши пардохт */}
      {showPaymentCheckPopup && createPortal(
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
                    const paymentMethod = currentPaymentMethod || 'Корти бонкӣ'
                    
                    // Таҳия кардани матни махсус барои телеграм
                    const priceToShow = getPriceInfo(book).final
                    openTelegram(`Салом! Ман ${userName} ҳастам. Маблағи китоби "${bookTitle}" (${priceToShow} смн) -ро бо ${paymentMethod} пардохт кардам аммо китоб дастрас нагардид. Лутфан китобро ба ман дастрас кунед.`)
                    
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

      {tgFallback && createPortal(
        <TelegramFallback bot={BOT_USERNAME} start={tgFallback} onClose={() => setTgFallback(null)} />,
        document.body
      )}
    </div>
  )
}

export default BookDetail


