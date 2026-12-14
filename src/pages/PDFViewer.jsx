import { useState, useEffect, useRef, useMemo } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Танзими PDF.js worker - ин зарур аст!
// react-pdf 10.2.0 бо pdfjs-dist версияи 3.11.174 кор мекунад
const pdfjsVersion = pdfjs.version || '3.11.174';

// Истифодаи worker аз node_modules (барои Vite)
try {
  // Усули 1: Истифодаи worker аз pdfjs-dist дар node_modules
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.js',
    import.meta.url
  ).toString();
  console.log('PDF worker set from node_modules');
} catch (error) {
  // Усули 2: Fallback ба CDN
  const workerSources = [
    `https://unpkg.com/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.js`,
    `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsVersion}/build/pdf.worker.min.js`,
    `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsVersion}/pdf.worker.min.js`,
  ];
  
  let workerSet = false;
  for (const src of workerSources) {
    try {
      pdfjs.GlobalWorkerOptions.workerSrc = src;
      workerSet = true;
      console.log('PDF worker set from CDN:', src);
      break;
    } catch (err) {
      console.warn('Failed to set PDF worker from', src, err);
    }
  }
  
  if (!workerSet) {
    console.error('Failed to set any PDF worker source. PDF files may not load correctly.');
  }
}

function PDFViewer({ pdfUrl, onClose, title = '' }) {
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [scale, setScale] = useState(1);
  const [isNightMode, setIsNightMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTwoPages, setShowTwoPages] = useState(false);
  const [pageWidth, setPageWidth] = useState(600);
  const containerRef = useRef(null);

  // Танзими андозаи саҳифа барои responsive
  useEffect(() => {
    const updateLayout = () => {
      const screenWidth = window.innerWidth;
      const mobile = screenWidth <= 768;
      const twoPages = screenWidth >= 1024;

      setShowTwoPages(twoPages);

      let newWidth;
      if (mobile) {
        newWidth = Math.max(240, screenWidth - 32);
      } else if (twoPages) {
        const availableWidth = screenWidth - 240;
        newWidth = Math.max(320, Math.min(640, availableWidth / 2));
      } else {
        newWidth = Math.max(360, Math.min(900, screenWidth - 320));
      }

      setPageWidth(newWidth);
    };

    updateLayout();
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, []);

  // Танзими fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  function onDocumentLoadSuccess({ numPages }) {
    setNumPages(numPages);
    setLoading(false);
    setError(null);
  }

  function onDocumentLoadError(error) {
    console.error('PDF load error:', error);
    setError(`Хатогӣ дар боркунии PDF: ${error.message || 'Неизвестная ошибка'}`);
    setLoading(false);
  }

  function goToPrevPage() {
    setPageNumber((prev) => Math.max(1, prev - 1));
  }

  function goToNextPage() {
    setPageNumber((prev) => Math.min(numPages, prev));
  }

  function handleZoomIn() {
    setScale((prev) => Math.min(prev + 0.25, 3));
  }

  function handleZoomOut() {
    setScale((prev) => Math.max(prev - 0.25, 0.5));
  }

  function toggleFullscreen() {
    if (!isFullscreen) {
      if (containerRef.current?.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  }

  function toggleNightMode() {
    setIsNightMode((prev) => !prev);
  }

  // Тайёр кардани URL-и PDF барои Firebase Storage
  const preparedUrl = useMemo(() => {
    if (!pdfUrl) return '';
    if (pdfUrl.includes('firebasestorage.googleapis.com')) {
      if (pdfUrl.includes('alt=media')) return pdfUrl;
      return pdfUrl.includes('?') ? `${pdfUrl}&alt=media` : `${pdfUrl}?alt=media`;
    }
    return pdfUrl;
  }, [pdfUrl]);

  const nightBackground = '#000000';
  const progress = numPages > 0 ? (pageNumber / numPages) * 100 : 0;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key === 'ArrowLeft') {
        goToPrevPage();
      } else if (e.key === 'ArrowRight') {
        goToNextPage();
      } else if (e.key === '+' || e.key === '=') {
        handleZoomIn();
      } else if (e.key === '-') {
        handleZoomOut();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'n' || e.key === 'N') {
        toggleNightMode();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [pageNumber, numPages]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: isNightMode ? nightBackground : '#f8fafc',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        userSelect: 'none',
      }}
    >
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: isNightMode ? '#1e293b' : '#f1f5f9',
      }}>
        <button
          onClick={onClose}
          style={{
            padding: '8px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            color: isNightMode ? '#e2e8f0' : '#64748b',
          }}
        >
          ← Бозгашт
        </button>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            onClick={toggleNightMode}
            style={{
              padding: '8px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: isNightMode ? '#fbbf24' : '#64748b',
            }}
            title={isNightMode ? 'Режими рӯз' : 'Режими шаб'}
          >
            {isNightMode ? '☀️' : '🌙'}
          </button>
          <button
            onClick={handleZoomOut}
            disabled={scale <= 0.5}
            style={{
              padding: '8px',
              border: 'none',
              background: 'transparent',
              cursor: scale <= 0.5 ? 'not-allowed' : 'pointer',
              color: isNightMode ? '#e2e8f0' : '#64748b',
              opacity: scale <= 0.5 ? 0.5 : 1,
            }}
          >
            ➖
          </button>
          <span style={{
            minWidth: '50px',
            textAlign: 'center',
            color: isNightMode ? '#e2e8f0' : '#64748b',
          }}>
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={handleZoomIn}
            disabled={scale >= 3}
            style={{
              padding: '8px',
              border: 'none',
              background: 'transparent',
              cursor: scale >= 3 ? 'not-allowed' : 'pointer',
              color: isNightMode ? '#e2e8f0' : '#64748b',
              opacity: scale >= 3 ? 0.5 : 1,
            }}
          >
            ➕
          </button>
          <button
            onClick={toggleFullscreen}
            style={{
              padding: '8px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: isNightMode ? '#e2e8f0' : '#64748b',
            }}
            title="Экрани пурра"
          >
            ⛶
          </button>
        </div>
      </div>

      {/* PDF Content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        display: 'flex',
        justifyContent: 'center',
        padding: '20px',
        backgroundColor: isNightMode ? nightBackground : '#f8fafc',
      }}>
        {loading && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: isNightMode ? '#e2e8f0' : '#64748b',
          }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{
                width: '40px',
                height: '40px',
                border: `4px solid ${isNightMode ? '#334155' : '#e2e8f0'}`,
                borderTopColor: '#3b82f6',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 16px',
              }} />
              <p>Боркунии PDF...</p>
            </div>
          </div>
        )}

        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
          }}>
            <p style={{ color: 'red' }}>{error}</p>
          </div>
        )}

        {!loading && !error && preparedUrl && (
          <div style={{
            display: 'flex',
            alignItems: 'start',
            justifyContent: 'center',
            gap: showTwoPages ? '32px' : '0',
            padding: '20px',
          }}>
            <Document
              file={preparedUrl}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={onDocumentLoadError}
              loading={
                <div style={{ textAlign: 'center', color: isNightMode ? '#e2e8f0' : '#64748b' }}>
                  <p>Боркунии PDF...</p>
                </div>
              }
              options={{
                cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsVersion}/cmaps/`,
                cMapPacked: true,
              }}
            >
              {numPages > 0 && pageNumber > 0 && pageNumber <= numPages && (
                <>
                  <div style={{
                    backgroundColor: isNightMode ? nightBackground : '#ffffff',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                    borderRadius: '4px',
                  }}>
                    <Page
                      pageNumber={pageNumber}
                      scale={scale}
                      width={pageWidth || 600}
                      renderTextLayer={true}
                      renderAnnotationLayer={true}
                      className={isNightMode ? 'pdf-page-night' : ''}
                    />
                  </div>
                  {showTwoPages && pageNumber < numPages && (
                    <div style={{
                      backgroundColor: isNightMode ? nightBackground : '#ffffff',
                      boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                      borderRadius: '4px',
                    }}>
                      <Page
                        pageNumber={pageNumber + 1}
                        scale={scale}
                        width={pageWidth || 600}
                        renderTextLayer={true}
                        renderAnnotationLayer={true}
                        className={isNightMode ? 'pdf-page-night' : ''}
                      />
                    </div>
                  )}
                </>
              )}
            </Document>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      {!loading && !error && numPages && (
        <>
          <button
            onClick={goToPrevPage}
            disabled={pageNumber <= 1}
            style={{
              position: 'absolute',
              left: '20px',
              top: '50%',
              transform: 'translateY(-50%)',
              padding: '12px',
              borderRadius: '50%',
              border: '1px solid #e2e8f0',
              backgroundColor: isNightMode ? '#1e293b' : 'white',
              cursor: pageNumber <= 1 ? 'not-allowed' : 'pointer',
              opacity: pageNumber <= 1 ? 0.5 : 1,
              color: isNightMode ? '#e2e8f0' : '#64748b',
            }}
          >
            ←
          </button>
          <button
            onClick={goToNextPage}
            disabled={pageNumber >= numPages}
            style={{
              position: 'absolute',
              right: '20px',
              top: '50%',
              transform: 'translateY(-50%)',
              padding: '12px',
              borderRadius: '50%',
              border: '1px solid #e2e8f0',
              backgroundColor: isNightMode ? '#1e293b' : 'white',
              cursor: pageNumber >= numPages ? 'not-allowed' : 'pointer',
              opacity: pageNumber >= numPages ? 0.5 : 1,
              color: isNightMode ? '#e2e8f0' : '#64748b',
            }}
          >
            →
          </button>
        </>
      )}

      {/* Footer */}
      {!loading && !error && numPages && (
        <div style={{
          padding: '12px 16px',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: isNightMode ? '#1e293b' : '#f1f5f9',
        }}>
          <p style={{
            fontSize: '14px',
            color: isNightMode ? '#e2e8f0' : '#64748b',
          }}>
            Саҳифа {pageNumber} аз {numPages}
          </p>
          <div style={{ flex: 1, margin: '0 16px' }}>
            <div style={{
              width: '100%',
              height: '6px',
              backgroundColor: isNightMode ? '#334155' : '#e2e8f0',
              borderRadius: '3px',
            }}>
              <div style={{
                width: `${progress}%`,
                height: '100%',
                backgroundColor: '#3b82f6',
                borderRadius: '3px',
                transition: 'width 0.3s ease',
              }} />
            </div>
          </div>
          <p style={{
            fontSize: '14px',
            color: isNightMode ? '#e2e8f0' : '#64748b',
          }}>
            {Math.round(progress)}%
          </p>
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .pdf-page-night {
          filter: invert(1) hue-rotate(180deg);
        }
      `}</style>
    </div>
  );
}

export default PDFViewer;
