import { useEffect, useState, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import '../styles/BookRead.css'
import { getBookById } from '../firebase/services/booksService'
import { getUserById, userHasBookAccess } from '../firebase/services/usersService'
// @ts-ignore — модули JS
import { isFreeBook } from '../lib/pricing'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
// @ts-ignore — модули JS
import { bookTitle, setTitle } from '../lib/pageTitle'
// @ts-ignore — модули JS
import { readPdfProgress, savePdfProgress, fetchCloudProgress, saveCloudProgress, newestProgress, rememberLocally } from '../lib/readingProgress'

// Танзими worker барои react-pdf версияи 9.1.0
// react-pdf 9.1.0 бо pdfjs-dist версияи 5.4.296 кор мекунад
const pdfjsVersion = pdfjs.version || '5.4.296'

// Истифодаи worker аз CDN
// Роҳҳои гуногун барои боркунии worker
const workerSources = [
  `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.mjs`,
  `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.js`,
  `https://unpkg.com/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.mjs`,
  `https://unpkg.com/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.js`,
]

// Таъин кардани worker
pdfjs.GlobalWorkerOptions.workerSrc = workerSources[0]

interface BookData {
  id?: string
  title?: string
  urlFile?: string
  fullUrl?: string
  demoUrl?: string
  pdfUrl?: string
  pdf?: string
  [key: string]: any
}

const BookRead = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const [book, setBook] = useState<BookData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number>(0)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [scale, setScale] = useState<number>(window.innerWidth >= 1024 ? 2.0 : 1.0)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(false)
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)
  const [pageWidth, setPageWidth] = useState<number>(600)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isDesktop, setIsDesktop] = useState<boolean>(window.innerWidth >= 1024)
  const [isUIHidden, setIsUIHidden] = useState<boolean>(false)
  // Касоне, ки китобро нахаридаанд ё ворид нашудаанд, танҳо 10%-и онро мехонанд
  const [ownsBook, setOwnsBook] = useState<boolean | null>(null)
  const [isSignedIn, setIsSignedIn] = useState<boolean>(false)
  const [showPaywall, setShowPaywall] = useState<boolean>(false)

  const buildPdfUrl = (raw: string | undefined) => {
    if (!raw) return ''
    if (raw.includes('firebasestorage.googleapis.com')) {
      if (raw.includes('alt=media')) return raw
      return raw.includes('?') ? `${raw}&alt=media` : `${raw}?alt=media`
    }
    return raw
  }

  const pdfUrl = useMemo(() => {
    if (!book) return ''
    return buildPdfUrl(
      book.urlFile ||
        (book as any).urlFile ||
        (book as any).fullPdfUrl ||
        (book as any).demoPdfUrl ||
        book.fullUrl ||
        book.demoUrl ||
        book.pdfUrl ||
        book.pdf ||
        ''
    )
  }, [book])

  useEffect(() => {
    const fetchBook = async () => {
      try {
        if (!id) {
          setError('ID-и китоб нодуруст аст.')
          setLoading(false)
          return
        }

        setLoading(true)
        const data = await getBookById(id)
        setBook(data as BookData)
        setTitle(bookTitle(data, 'Хондан: '))
        setError(null)
      } catch (err) {
        console.error('Хатогии гирифтани китоб барои хондан:', err)
        setError('Китоб ёфт нашуд ё хатогӣ дар боргирии маълумот.')
      } finally {
        setLoading(false)
      }
    }

    fetchBook()
  }, [id])

  // Муайян кардани дастрасии пурра: китоби ройгон ё харидашуда
  useEffect(() => {
    if (!book || !id) return
    if (isFreeBook(book)) {
      setOwnsBook(true)
      return
    }
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setIsSignedIn(Boolean(user))
      if (!user) {
        setOwnsBook(false)
        return
      }
      try {
        const data: any = await getUserById(user.uid)
        setOwnsBook(userHasBookAccess(data, id))
      } catch {
        setOwnsBook(false)
      }
    })
    return () => unsubscribe()
  }, [book, id])

  // Шумораи саҳифаҳое, ки хондан мумкин аст
  const allowedPages = ownsBook ? numPages : Math.max(1, Math.ceil(numPages * 0.1))
  const isPreview = ownsBook === false && numPages > 0

  // Давоми хониш: саҳифаи охиринро барқарор ва нигоҳ медорем
  const restoredRef = useRef<string | null>(null)
  useEffect(() => {
    if (!id || numPages <= 0 || ownsBook === null || restoredRef.current === id) return
    let cancelled = false
    const uid = auth.currentUser?.uid
    // Саҳифаи охирин: аз ин браузер ё аз ҳисоб (агар дар барнома ё дастгоҳи дигар хонда бошад) — навтаринаш
    const restore = async () => {
      const local = readPdfProgress(id)
      const cloud = uid ? await fetchCloudProgress(uid, id) : null
      if (cancelled) return
      const best: any = newestProgress(local && { ...local, bookId: id }, cloud)
      if (best === cloud && cloud) rememberLocally(cloud)
      restoredRef.current = id
      let page = Number(best?.page) || 0
      // Агар дар барнома бо хонандаи EPUB хонда шуда бошад, шумораи саҳифаҳо дигар аст — аз рӯи фоиз
      const total = Number(best?.total) || 0
      if (total > 0 && total !== numPages) page = Math.max(1, Math.round((page / total) * numPages))
      if (page > 1) setCurrentPage(Math.min(page, allowedPages, numPages))
    }
    restore()
    return () => { cancelled = true }
  }, [id, numPages, ownsBook, allowedPages])

  // Нигоҳ доштан: дар браузер фавран, дар ҳисоб — пас аз 1.5 сония (то ҳар варақ дархост нафиристад)
  useEffect(() => {
    if (!id || numPages <= 0 || restoredRef.current !== id) return
    savePdfProgress(id, currentPage, numPages)
    const uid = auth.currentUser?.uid
    if (!uid) return
    const t = setTimeout(() => {
      saveCloudProgress(uid, { bookId: id, bookName: book?.title, page: currentPage, total: numPages })
    }, 1500)
    return () => clearTimeout(t)
  }, [id, currentPage, numPages, book?.title])

  // Отслеживание размера экрана
  useEffect(() => {
    const handleResize = () => {
      const screenWidth = window.innerWidth
      const desktop = screenWidth >= 1024
      setIsDesktop(desktop)

      let newWidth
      if (!desktop) {
        // Телефон ва планшет (ҳам амудӣ, ҳам уфуқӣ): саҳифа тамоми паҳнои экранро мегирад
        newWidth = Math.max(240, screenWidth - 12)
        if (scale > 1.5) {
          setScale(1.0)
        }
      } else if (screenWidth <= 768) {
        newWidth = Math.max(240, screenWidth - 16)
        // Танзим кардани scale барои мобилӣ
        if (scale > 1.5) {
          setScale(1.0)
        }
      } else if (desktop) {
        const availableWidth = screenWidth - 240
        newWidth = Math.max(320, Math.min(640, availableWidth / 2))
      } else {
        newWidth = Math.max(360, Math.min(900, screenWidth - 320))
      }

      setPageWidth(newWidth)
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [scale])

  // Назорат кардани режими full screen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  // Ҳангоми иваз шудани саҳифа ба аввали он бармегардем (дар ҳолати уфуқӣ саҳифа дароз аст)
  useEffect(() => {
    document.querySelector('.book-read-content')?.scrollTo({ top: 0 })
  }, [currentPage])

  const canFullscreen = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled)

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    setCurrentPage(1)
    setError(null)
  }

  const onDocumentLoadError = (error: Error) => {
    console.error('PDF load error:', error)
    setError(`Хатогӣ дар боркунии файли PDF: ${error.message || 'Неизвестная ошибка'}`)
  }

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev)
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      // Дар экрани пурра гардиши экран (уфуқӣ) ҳамеша иҷозат дода мешавад
      Promise.resolve(containerRef.current?.requestFullscreen?.())
        .then(() => (screen.orientation as any)?.unlock?.())
        .catch(() => {})
    } else {
      document.exitFullscreen?.()
    }
  }

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.2, 3))
  }

  const handleZoomOut = () => {
    setScale((prev) => Math.max(prev - 0.2, 0.5))
  }

  const handlePrevPage = () => {
    setCurrentPage((prev) => Math.max(1, prev - 1))
  }

  const handleNextPage = () => {
    if (currentPage >= allowedPages) {
      if (isPreview) setShowPaywall(true)
      return
    }
    setCurrentPage((prev) => Math.min(allowedPages, prev + 1))
  }

  // Touch events барои мобилӣ
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)

  const minSwipeDistance = 50

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return
    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe && currentPage <= numPages) {
      handleNextPage()
    }
    if (isRightSwipe && currentPage > 1) {
      handlePrevPage()
    }
  }

  const handlePageInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const page = parseInt(e.target.value)
    if (page >= 1 && page <= numPages) {
      if (page > allowedPages) {
        setCurrentPage(allowedPages)
        if (isPreview) setShowPaywall(true)
        return
      }
      setCurrentPage(page)
    }
  }

  // Memoize кардани options барои Document
  const documentOptions = useMemo(
    () => ({
      cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsVersion}/cmaps/`,
      cMapPacked: true,
      // Беҳтар кардани сифати рендеринг
      verbosity: 0, // Кам кардани логҳо
      disableAutoFetch: false,
      disableStream: false,
    }),
    [pdfjsVersion]
  )

  // Ҳисоб кардани devicePixelRatio барои сифати баланд
  const devicePixelRatio = window.devicePixelRatio || 1
  const renderScale = scale * devicePixelRatio

  // Функсия барои пинҳон/намоиш кардани UI
  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Санҷидани клик дар маркази PDF (на дар тугмаҳо ё контролҳо)
    const target = e.target as HTMLElement
    if (
      target.closest('.book-read-toolbar') ||
      target.closest('.book-read-footer') ||
      target.closest('button') ||
      target.closest('input')
    ) {
      return
    }
    // Дар телефон: зарба ба канори чап/рост — саҳифаи қаблӣ/навбатӣ, ба мобайн — менюҳо
    if (!isDesktop) {
      const x = e.clientX / window.innerWidth
      if (x < 0.28) { handlePrevPage(); return }
      if (x > 0.72) { handleNextPage(); return }
    }
    setIsUIHidden((prev) => !prev)
  }

  if (loading) {
    return (
      <div className="book-read-page">
        <div className="pdf-loading">
          <div className="loading-spinner" />
          <p>Боркунии китоб...</p>
        </div>
      </div>
    )
  }

  if (error || !book) {
    return (
      <div className="book-read-page">
        <div className="pdf-error">
          <p>{error || 'Китоби PDF ёфт нашуд.'}</p>
          <button onClick={() => navigate(-1)}>Бозгашт</button>
        </div>
      </div>
    )
  }

  if (!pdfUrl) {
    return (
      <div className="book-read-page">
        <div className="pdf-error">
          <p>Барои ин китоб URL-и файли PDF дар база сабт нашудааст.</p>
          <button onClick={() => navigate(-1)}>Бозгашт</button>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`book-read-page ${isDarkMode ? 'dark-mode' : ''}`}
    >
      {/* Панелҳои телефон: тунук ва болои саҳифа шинокунанда */}
      {!isDesktop && (
        <>
          <div className={`mr-top ${isUIHidden ? 'mr-hidden' : ''}`}>
            <button type="button" className="mr-icon" onClick={() => navigate(-1)} aria-label="Бозгашт">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <div className="mr-title">{book.title || 'Китоб'}</div>
            <div className="mr-zoom">
              <button type="button" onClick={handleZoomOut} disabled={scale <= 0.5} aria-label="Хурд кардан">−</button>
              <span>{Math.round(scale * 100)}%</span>
              <button type="button" onClick={handleZoomIn} disabled={scale >= 3} aria-label="Калон кардан">+</button>
            </div>
            <button type="button" className="mr-icon" onClick={toggleDarkMode} aria-label={isDarkMode ? 'Режими равшан' : 'Режими шаб'}>
              {isDarkMode ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
              )}
            </button>
            {canFullscreen && (
              <button type="button" className="mr-icon" onClick={toggleFullscreen} aria-label={isFullscreen ? 'Хуруҷ аз экрани пурра' : 'Экрани пурра'}>
                {isFullscreen ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
                )}
              </button>
            )}
          </div>

          <div className={`mr-bottom ${isUIHidden ? 'mr-hidden' : ''}`}>
            <div className="mr-slider-row">
              <button type="button" className="mr-icon" onClick={handlePrevPage} disabled={currentPage <= 1} aria-label="Саҳифаи қаблӣ">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <div className="mr-track">
                {isPreview && numPages > 0 && (
                  <div className="mr-track-limit" style={{ left: `${(allowedPages / numPages) * 100}%` }} />
                )}
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, numPages)}
                  value={currentPage}
                  onChange={handlePageInput}
                  aria-label="Саҳифа"
                  style={{ ['--mr-fill' as any]: `${numPages > 1 ? ((currentPage - 1) / (numPages - 1)) * 100 : 0}%` }}
                />
              </div>
              <button type="button" className="mr-icon" onClick={handleNextPage} disabled={currentPage >= numPages} aria-label="Саҳифаи навбатӣ">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
              </button>
            </div>
            <div className="mr-meta">
              <span>{currentPage} / {numPages || 0}</span>
              {isPreview && <span className="mr-badge">Порчаи ройгон · {allowedPages} саҳ.</span>}
              <span>{numPages ? Math.round((currentPage / numPages) * 100) : 0}%</span>
            </div>
          </div>
        </>
      )}

      {/* Modern Toolbar */}
      {isDesktop && (
      <div className={`book-read-toolbar modern-toolbar ${isUIHidden ? 'hidden' : ''}`}>
        <div className="toolbar-left">
          <button className="toolbar-btn modern-btn" onClick={() => navigate(-1)} title="Бозгашт">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="toolbar-title">{book.title || 'Китоб'}</div>
        </div>

        <div className="toolbar-center">
          <button
            className="toolbar-btn modern-btn"
            onClick={handlePrevPage}
            disabled={currentPage <= 1}
            title="Саҳифаи қаблӣ"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="page-controls">
            <input
              type="number"
              min="1"
              max={numPages}
              value={currentPage}
              onChange={handlePageInput}
              className="page-input"
            />
            <span className="page-separator">/</span>
            <span className="page-total">{numPages}</span>
          </div>
          <button
            className="toolbar-btn modern-btn"
            onClick={handleNextPage}
            disabled={currentPage >= numPages || (!isPreview && currentPage >= allowedPages)}
            title="Саҳифаи навбатӣ"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </div>

        <div className="toolbar-right">
          <button
            className="toolbar-btn modern-btn"
            onClick={handleZoomOut}
            disabled={scale <= 0.5}
            title="Хурд кардан"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M8 11h6" />
            </svg>
          </button>
          <span className="zoom-level">{Math.round(scale * 100)}%</span>
          <button
            className="toolbar-btn modern-btn"
            onClick={handleZoomIn}
            disabled={scale >= 3}
            title="Калон кардан"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <path d="M11 8v6M8 11h6" />
            </svg>
          </button>
          <button
            className="toolbar-btn modern-btn"
            onClick={toggleDarkMode}
            title={isDarkMode ? 'Режими равшан' : 'Режими шаб'}
          >
            {isDarkMode ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
          </button>
          <button
            className="toolbar-btn modern-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Хуруҷ аз экрани пурра' : 'Экрани пурра'}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3" />
            </svg>
          </button>
        </div>
      </div>

      )}

      {/* PDF Content */}
      <div
        className={`book-read-content modern-content ${!isDesktop ? 'mr-content' : ''}`}
        onClick={handleContentClick}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {error && (
          <div className="pdf-error-banner">
            <p>{error}</p>
            <button onClick={() => setError(null)}>✕</button>
          </div>
        )}
        <div className={`pdf-canvas-container ${isDesktop ? 'two-pages' : 'single-page'}`}>
          {pdfUrl && (
            <Document
              file={pdfUrl}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={onDocumentLoadError}
              loading={
                <div className="pdf-loading-state">
                  <div className="loading-spinner" />
                  <p>Интизори загрузкаи PDF...</p>
                </div>
              }
              options={documentOptions}
            >
              {numPages > 0 && currentPage > 0 && currentPage <= numPages && (
                <div className="pdf-canvas-wrapper">
                  <div className="pdf-page-wrapper">
                    <Page
                      pageNumber={currentPage}
                      scale={renderScale}
                      width={pageWidth || 600}
                      renderTextLayer={true}
                      renderAnnotationLayer={true}
                      renderMode="canvas"
                      className={isDarkMode ? 'pdf-page-night' : ''}
                    />
                  </div>
                  {isDesktop && currentPage < allowedPages && (
                    <div className="pdf-page-wrapper">
                      <Page
                        pageNumber={currentPage + 1}
                        scale={renderScale}
                        width={pageWidth || 600}
                        renderTextLayer={true}
                        renderAnnotationLayer={true}
                        renderMode="canvas"
                        className={isDarkMode ? 'pdf-page-night' : ''}
                      />
                    </div>
                  )}
                </div>
              )}
            </Document>
          )}
          {showPaywall && isPreview && (
            <div className="read-paywall" role="dialog" aria-label="Порчаи ройгон тамом шуд">
              <div className="read-paywall-card">
                <div className="read-paywall-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" />
                  </svg>
                </div>
                <h3>Порчаи ройгон тамом шуд</h3>
                <p>
                  Шумо {allowedPages} саҳифаи аввалро аз {numPages} хондед.
                  Барои хондани тамоми китоб онро харед.
                </p>
                <button type="button" className="read-paywall-buy" onClick={() => navigate(`/book/${id}?buy=1`)}>
                  Харидан{Number(book.price) > 0 ? ` · ${Number(book.price)} смн` : ''}
                </button>
                {!isSignedIn && (
                  <button type="button" className="read-paywall-secondary" onClick={() => navigate('/login')}>
                    Аллакай харидаед? Ворид шавед
                  </button>
                )}
                <button type="button" className="read-paywall-close" onClick={() => setShowPaywall(false)}>
                  Баргаштан ба хондан
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      {isDesktop && (
      <div className={`book-read-footer modern-footer ${isUIHidden ? 'hidden' : ''}`}>
        <div className="footer-left">
          <span className="page-info">
            Саҳифа {currentPage} аз {numPages || 0}
          </span>
          {isPreview && <span className="preview-badge">Порчаи ройгон · {allowedPages} саҳ.</span>}
        </div>
        <div className="footer-center">
          <div className="progress-bar-container">
            <div 
              className="progress-bar-fill"
              style={{ width: `${numPages ? (currentPage / numPages) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="footer-right">
          <span className="progress-percentage">
            {numPages ? Math.round((currentPage / numPages) * 100) : 0}%
          </span>
        </div>
      </div>
      )}
    </div>
  )
}

export default BookRead
