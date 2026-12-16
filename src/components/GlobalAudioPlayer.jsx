import { useLocation, useNavigate } from 'react-router-dom'
import { useAudioPlayer } from '../audio/AudioPlayerProvider'
import MobileAudioPlayer, { fmt } from './MobileAudioPlayer'
import { Toast } from './SignInSheet'
import useIsMobile from '../hooks/useIsMobile'
import replay10Icon from '../assats/replay_10.png'
import forward10Icon from '../assats/forward_10.png'
import repeatOneIcon from '../assats/repeat_one.png'
import '../styles/BookDetail.css'

const fmtDur = (str, fallback) => (str && typeof str === 'string' ? str : fallback)

// Плеери аудио дар ҳамаи саҳифаҳо (берун аз саҳифаи китоб низ)
const GlobalAudioPlayer = ({ navVisible = false }) => {
  const player = useAudioPlayer()
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    book, track, tracks, isPlaying, currentTime, duration, isRepeatOne, notice,
    toggle, skip, seek, prev, next, close, goTo, isUnlocked, setRepeatOne, audioRef
  } = player

  const toast = <Toast toast={notice} />
  if (!track || !book) return toast

  // Дар саҳифаи хондан плеер пинҳон аст, аммо аудио идома меёбад
  const isReader = /\/book\/[^/]+\/read/.test(location.pathname)
  if (isReader) return toast

  if (isMobile) {
    return (
      <>
        {toast}
        <MobileAudioPlayer
          audioRef={audioRef}
          book={book}
          track={track}
          tracks={tracks}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          isRepeatOne={isRepeatOne}
          navVisible={navVisible}
          isTrackUnlocked={(t) => isUnlocked(t)}
          onToggle={toggle}
          onPrev={prev}
          onNext={() => next(false)}
          onSkip={skip}
          onSeek={seek}
          onRepeat={() => setRepeatOne(!isRepeatOne)}
          onClose={close}
          onOpenBook={() => navigate(`/book/${book.id}`)}
          onSelectTrack={(t) => {
            if (String(t.id) === String(track.id)) { if (!isPlaying) toggle(); return }
            if (!isUnlocked(t)) {
              player.notify('Ин боб пас аз харидани китоб дастрас мешавад')
              navigate(`/book/${book.id}?buy=1`)
              return
            }
            goTo(t)
          }}
        />
      </>
    )
  }

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0
  const goToBook = () => navigate(`/book/${book.id}`)

  return (
    <>
      {toast}
      <div className="media-player">
      <div className="media-player-content">
        <div className="media-player-header" onClick={goToBook} style={{ cursor: 'pointer' }} title="Ба саҳифаи китоб">
          <h4 className="media-player-track-title">{track.title || book.title}</h4>
          <p className="media-player-track-subtitle">{track.subtitle || book.author || book.narrator}</p>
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
            <span>{fmt(currentTime)}</span>
            <span>{fmtDur(track.duration, fmt(duration))}</span>
          </div>
        </div>
        <div className="media-player-controls">
          <button 
            className="media-player-control-btn skip-backward"
            onClick={prev}
            title="Треки қаблӣ"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="11 19 2 12 11 5 11 19"></polygon>
              <polygon points="22 19 13 12 22 5 22 19"></polygon>
            </svg>
          </button>
          <button 
            className="media-player-control-btn rewind-10"
            onClick={() => skip(-10)}
            title="10 сония ба қафо"
          >
            <img src={replay10Icon} alt="10 сония ба қафо" />
          </button>
          <button 
            className="media-player-play-btn"
            onClick={toggle}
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
            onClick={() => skip(10)}
            title="10 сония ба пеш"
          >
            <img src={forward10Icon} alt="10 сония ба пеш" />
          </button>
          <button 
            className="media-player-control-btn skip-forward"
            onClick={() => next(false)}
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
            onClick={() => setRepeatOne(!isRepeatOne)}
            title={isRepeatOne ? "Repeat one фаъол" : "Repeat one"}
          >
            <img src={repeatOneIcon} alt="Repeat one" />
          </button>
        </div>
        <button 
          className="media-player-close-btn"
          onClick={close}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>
    </>
  )
}

export default GlobalAudioPlayer
