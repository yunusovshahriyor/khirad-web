import { useState, useEffect, useRef, useCallback } from 'react'
import '../styles/StoriesViewer.css'

const StoriesViewer = ({ stories, currentStoryIndex, onClose, onStoryViewed, onStoryChange }) => {
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [isMessageExpanded, setIsMessageExpanded] = useState(false)
  const videoRef = useRef(null)
  const progressIntervalRef = useRef(null)
  const currentStory = stories[currentStoryIndex]

  const handleNextStory = useCallback(() => {
    if (currentStoryIndex < stories.length - 1) {
      const nextIndex = currentStoryIndex + 1
      // Иҷро кардани callback-ҳо дар setTimeout
      setTimeout(() => {
        if (onStoryViewed && stories[currentStoryIndex]) {
          onStoryViewed(stories[currentStoryIndex].id)
        }
        if (onStoryChange) {
          onStoryChange(nextIndex)
        }
      }, 0)
    } else {
      setTimeout(() => {
        if (onStoryViewed && stories[currentStoryIndex]) {
          onStoryViewed(stories[currentStoryIndex].id)
        }
        onClose()
      }, 0)
    }
  }, [currentStoryIndex, stories, onStoryViewed, onStoryChange, onClose])

  const handleNextMedia = useCallback(() => {
    if (!currentStory || !currentStory.media) return
    
    if (currentStory.media.length > currentMediaIndex + 1) {
      setCurrentMediaIndex(prev => prev + 1)
      setProgress(0)
    } else {
      handleNextStory()
    }
  }, [currentStory, currentMediaIndex, handleNextStory])

  useEffect(() => {
    if (!currentStory || !currentStory.media || currentStory.media.length === 0) {
      // Иҷро кардани onClose дар setTimeout, то дар вақти render набошад
      setTimeout(() => {
        onClose()
      }, 0)
      return
    }

    // Баргардондани индекс ба 0 ҳангоми тағйири сторис
    setCurrentMediaIndex(0)
    setProgress(0)
    setIsPaused(false)
    setIsMessageExpanded(false)

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
      }
    }
  }, [currentStoryIndex, currentStory])

  useEffect(() => {
    if (isPaused || !currentStory || !currentStory.media) return

    const safeMediaIndex = Math.min(currentMediaIndex, currentStory.media.length - 1)
    const media = currentStory.media[safeMediaIndex]
    if (!media) return

    const duration = media.duration || 5000 // 5 секунд по умолчанию

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNextMedia()
          return 0
        }
        return prev + (100 / (duration / 100))
      })
    }, 100)

    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
      }
    }
  }, [currentMediaIndex, isPaused, currentStory, handleNextMedia])

  useEffect(() => {
    if (videoRef.current) {
      if (isPaused) {
        videoRef.current.pause()
      } else {
        videoRef.current.play().catch(console.error)
      }
      videoRef.current.muted = isMuted
    }
  }, [isPaused, isMuted])

  // Пинҳон кардани Sidebar ҳангоми кушода шудани StoriesViewer
  useEffect(() => {
    document.body.classList.add('stories-viewer-open')
    return () => {
      document.body.classList.remove('stories-viewer-open')
    }
  }, [])

  const handlePrevStory = useCallback(() => {
    if (currentStoryIndex > 0) {
      const prevIndex = currentStoryIndex - 1
      setTimeout(() => {
        if (onStoryChange) {
          onStoryChange(prevIndex)
        }
      }, 0)
    } else {
      setTimeout(() => {
        onClose()
      }, 0)
    }
  }, [currentStoryIndex, onStoryChange, onClose])

  const handlePrevMedia = useCallback(() => {
    if (!currentStory || !currentStory.media) return
    
    if (currentMediaIndex > 0) {
      setCurrentMediaIndex(prev => prev - 1)
      setProgress(0)
    } else {
      handlePrevStory()
    }
  }, [currentStory, currentMediaIndex, handlePrevStory])

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const width = rect.width

    if (clickX < width / 2) {
      handlePrevMedia()
    } else {
      handleNextMedia()
    }
  }

  if (!currentStory || !currentStory.media || currentStory.media.length === 0) {
    return null
  }

  // Санҷидани индекси ҷорӣ
  const safeMediaIndex = Math.min(currentMediaIndex, currentStory.media.length - 1)
  const currentMedia = currentStory.media[safeMediaIndex]
  
  if (!currentMedia) {
    return null
  }

  const isVideo = currentMedia.type === 'video'

  // Тафтиш кардани он, ки оё message зиёд аз 3 қатор аст ё не
  const messageText = currentMedia.message || ''
  const messageLines = messageText
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
  const approximateCharsPerLine = 50
  const shouldShowMessageToggle =
    messageLines.length > 3 ||
    messageText.length > 3 * approximateCharsPerLine

  return (
    <div className="stories-viewer-overlay" onClick={onClose}>
      <div className="stories-viewer-container" onClick={(e) => e.stopPropagation()}>
        {/* Progress bars */}
        <div className="stories-progress-container">
          {currentStory.media.map((_, index) => {
            const safeMediaIndex = Math.min(currentMediaIndex, currentStory.media.length - 1)
            return (
              <div key={index} className="stories-progress-bar">
                <div
                  className={`stories-progress-fill ${index === safeMediaIndex ? 'active' : ''} ${index < safeMediaIndex ? 'completed' : ''}`}
                  style={{
                    width: index === safeMediaIndex ? `${progress}%` : index < safeMediaIndex ? '100%' : '0%'
                  }}
                />
              </div>
            )
          })}
        </div>

        {/* Header */}
        <div className="stories-viewer-header">
          <div className="stories-viewer-user">
            <div className="stories-viewer-avatar">
              {currentStory.image ? (
                <img src={currentStory.image} alt={currentStory.title} />
              ) : (
                <div className="stories-viewer-avatar-placeholder">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M12 8v8M8 12h8"></path>
                  </svg>
                </div>
              )}
            </div>
            <div className="stories-viewer-user-info">
              <span className="stories-viewer-username">{currentStory.title}</span>
              <span className="stories-viewer-time">Ҳозир</span>
            </div>
          </div>
          <div className="stories-viewer-actions">
            <button
              className="stories-viewer-action-btn"
              onClick={() => setIsPaused(!isPaused)}
              title={isPaused ? 'Пахш' : 'Таваққуф'}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {isPaused ? (
                  <polygon points="5 3 19 12 5 21 5 3"></polygon>
                ) : (
                  <>
                    <rect x="6" y="4" width="4" height="16"></rect>
                    <rect x="14" y="4" width="4" height="16"></rect>
                  </>
                )}
              </svg>
            </button>
            <button
              className="stories-viewer-action-btn"
              onClick={onClose}
              title="Пӯшидан"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        {/* Media content */}
        <div className="stories-viewer-content" onClick={handleClick}>
          {isVideo ? (
            <video
              ref={videoRef}
              src={currentMedia.url}
              className="stories-viewer-media"
              loop={false}
              onEnded={handleNextMedia}
              onError={(e) => {
                console.error('Хатогии пахши видео:', e)
                // Гузаштан ба расми нав агар видео кор накунад
                setTimeout(() => handleNextMedia(), 1000)
              }}
              playsInline
            />
          ) : (
            <img
              src={currentMedia.url}
              alt={currentStory.title}
              className="stories-viewer-media"
              onError={(e) => {
                console.error('Хатогии бор кардани расм:', e)
                // Гузаштан ба расми нав агар расм бор нашавад
                setTimeout(() => handleNextMedia(), 1000)
              }}
            />
          )}
        </div>

        {/* Footer with title and message */}
        {(currentMedia.title || currentMedia.message) && (
          <div className="stories-viewer-footer">
            {currentMedia.title && (
              <h3 className="stories-viewer-media-title">{currentMedia.title}</h3>
            )}
            {currentMedia.message && (
              <p className={`stories-viewer-media-message ${isMessageExpanded ? 'expanded' : ''}`}>
                {currentMedia.message}
                {shouldShowMessageToggle && (
                  <span className="message-toggle-wrapper">
                    {' '}
                    <button 
                      className="message-toggle-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsMessageExpanded(!isMessageExpanded)
                      }}
                    >
                      {isMessageExpanded ? 'Камтар' : 'Бештар...'}
                    </button>
                  </span>
                )}
              </p>
            )}
          </div>
        )}

        {/* Navigation arrows */}
        <button
          className="stories-viewer-nav stories-viewer-nav-prev"
          onClick={handlePrevMedia}
          aria-label="Гузаштан ба қаблӣ"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
        </button>
        <button
          className="stories-viewer-nav stories-viewer-nav-next"
          onClick={handleNextMedia}
          aria-label="Гузаштан ба баъдӣ"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    </div>
  )
}

export default StoriesViewer

