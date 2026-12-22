import { useLocation, useNavigate } from 'react-router-dom'
import { useAudioPlayer } from '../audio/AudioPlayerProvider'
import MobileAudioPlayer from './MobileAudioPlayer'
import { Toast } from './SignInSheet'
import useIsMobile from '../hooks/useIsMobile'
import DesktopAudioPlayer from './DesktopAudioPlayer'
import '../styles/BookDetail.css'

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

  const selectTrack = (t) => {
    if (String(t.id) === String(track.id)) { if (!isPlaying) toggle(); return }
    if (!isUnlocked(t)) {
      player.notify('Ин боб пас аз харидани китоб дастрас мешавад')
      navigate(`/book/${book.id}?buy=1`)
      return
    }
    goTo(t)
  }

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
          onSelectTrack={selectTrack}
        />
      </>
    )
  }

  return (
    <>
      {toast}
      <DesktopAudioPlayer
        audioRef={audioRef}
        book={book}
        track={track}
        tracks={tracks}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        isRepeatOne={isRepeatOne}
        isTrackUnlocked={(t) => isUnlocked(t)}
        onToggle={toggle}
        onPrev={prev}
        onNext={() => next(false)}
        onSkip={skip}
        onSeek={seek}
        onRepeat={() => setRepeatOne(!isRepeatOne)}
        onClose={close}
        onOpenBook={() => navigate(`/book/${book.id}`)}
        onSelectTrack={selectTrack}
      />
    </>
  )
}

export default GlobalAudioPlayer
