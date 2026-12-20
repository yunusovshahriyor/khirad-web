import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { readSavedPosition, readSavedRate } from '../components/MobileAudioPlayer'
import { analyserConnected, corsOk, resumeAnalyser } from './analyser'

// Плеери аудиои умумӣ барои тамоми сайт.
// Аудио ҳангоми гузаштан аз саҳифа ба саҳифа (масалан ба «Хондан») қатъ намешавад,
// ва ҳангоми баргаштан ба саҳифаи китоб ҳамон боб ва ҳамон вақт нишон дода мешавад.

const AudioPlayerContext = createContext(null)
export const useAudioPlayer = () => useContext(AudioPlayerContext)

const trackUrl = (track) =>
  track?.audioUrl || `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${track?.id}.mp3`

export const isTrackUnlockedFor = (book, track, purchased) =>
  !track?.locked || purchased || (Number(book?.price) || 0) <= 0

export const AudioPlayerProvider = ({ children }) => {
  const audioRef = useRef(null)
  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.preload = 'auto'
  }

  const [session, setSession] = useState(null) // { book, tracks, purchased }
  const [track, setTrack] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isRepeatOne, setIsRepeatOne] = useState(false)
  const [notice, setNotice] = useState(null) // { message, type, id }
  const noticeTimer = useRef(null)

  // Ҳамеша арзишҳои охирин барои event-ҳои аудио
  const stateRef = useRef({})
  stateRef.current = { session, track, isRepeatOne }

  const notify = useCallback((message, type = 'info') => {
    clearTimeout(noticeTimer.current)
    setNotice({ message, type, id: Date.now() })
    noticeTimer.current = setTimeout(() => setNotice(null), 3200)
  }, [])

  const isUnlocked = useCallback((t, s = stateRef.current.session) =>
    isTrackUnlockedFor(s?.book, t, s?.purchased), [])

  const load = useCallback((book, t) => {
    const audio = audioRef.current
    if (!audio || !t) return
    const url = trackUrl(t)
    // CORS лозим аст, то мавҷи садо аудиоро «шунавад». Агар мавҷ аллакай пайваст бошад,
    // ҳамеша CORS — аудиои бе CORS аз AudioContext хомӯш мегузарад.
    audio.crossOrigin = corsOk(url) || analyserConnected() ? 'anonymous' : null
    audio.src = url
    audio.defaultPlaybackRate = readSavedRate()
    audio.playbackRate = audio.defaultPlaybackRate
    setCurrentTime(0)
    setDuration(0)
    const saved = book?.id ? readSavedPosition(book.id) : null
    if (saved && String(saved.trackId) === String(t.id) && saved.time > 5) {
      audio.addEventListener('loadedmetadata', () => {
        if (!audio.duration || saved.time < audio.duration - 5) audio.currentTime = saved.time
      }, { once: true })
    }
    audio.play().catch(err => {
      if (err?.name !== 'AbortError') console.error('Хатогии play кардани аудио:', err)
      setIsPlaying(false)
    })
    setIsPlaying(true)
  }, [])

  // Оғози пахши боб (ё таваққуф, агар ҳамон боб пахш шуда истода бошад)
  const playTrack = useCallback((book, tracks, t, { purchased = false } = {}) => {
    const cur = stateRef.current
    const audio = audioRef.current
    const same = cur.session?.book?.id === book?.id && cur.track && String(cur.track.id) === String(t.id)
    setSession({ book, tracks, purchased })
    if (same && audio?.src) {
      if (audio.paused) audio.play().catch(() => {})
      else audio.pause()
      return
    }
    setTrack(t)
    load(book, t)
  }, [load])

  // Маълумоти китобро нав мекунад (масалан баъд аз харид) бе қатъ кардани пахш
  const updateSession = useCallback((bookId, patch) => {
    setSession(s => (s && s.book?.id === bookId ? { ...s, ...patch } : s))
  }, [])

  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a || !a.src) return
    if (a.paused) a.play().catch(() => {})
    else a.pause()
  }, [])

  const seek = useCallback((t) => {
    const a = audioRef.current
    if (!a) return
    a.currentTime = Math.max(0, Math.min(t, a.duration || t))
    setCurrentTime(a.currentTime)
  }, [])

  const skip = useCallback((delta) => {
    const a = audioRef.current
    if (a) seek(a.currentTime + delta)
  }, [seek])

  const close = useCallback(() => {
    const a = audioRef.current
    if (a) {
      a.pause()
      a.removeAttribute('src')
      a.load()
    }
    setIsPlaying(false)
    setTrack(null)
    setSession(null)
    setCurrentTime(0)
    setDuration(0)
  }, [])

  const goTo = useCallback((t) => {
    const { session: s } = stateRef.current
    if (!s || !t) return
    setTrack(t)
    load(s.book, t)
  }, [load])

  // Боби қаблӣ: агар зиёда аз 3 сония гузашта бошад — ҳамин боб аз аввал
  const prev = useCallback(() => {
    const { session: s, track: t } = stateRef.current
    const a = audioRef.current
    if (!s || !t) return
    if (a && a.currentTime > 3) { seek(0); return }
    const i = s.tracks.findIndex(x => String(x.id) === String(t.id))
    if (i > 0) goTo(s.tracks[i - 1])
    else seek(0)
  }, [goTo, seek])

  // Боби навбатӣ; ҳангоми гузариши худкор бобҳои қулфдор пахш намешаванд
  const next = useCallback((auto = false) => {
    const { session: s, track: t } = stateRef.current
    if (!s || !t) return false
    const i = s.tracks.findIndex(x => String(x.id) === String(t.id))
    const nxt = s.tracks[i + 1]
    if (!nxt) {
      if (auto) notify('Китоб ба охир расид', 'success')
      return false
    }
    if (!isUnlocked(nxt, s)) {
      audioRef.current?.pause()
      notify('Бобҳои навбатӣ пас аз харидани китоб дастрас мешаванд')
      return false
    }
    goTo(nxt)
    return true
  }, [goTo, isUnlocked, notify])

  // Event-ҳои элементи аудио (як бор)
  const nextRef = useRef(next)
  nextRef.current = next
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const onTime = () => setCurrentTime(a.currentTime)
    const onDur = () => setDuration(isFinite(a.duration) ? a.duration : 0)
    const onPlay = () => { resumeAnalyser(); setIsPlaying(true) }
    const onPause = () => setIsPlaying(false)
    const onEnded = () => {
      if (stateRef.current.isRepeatOne) {
        a.currentTime = 0
        a.play().catch(() => setIsPlaying(false))
      } else if (a.dataset.stopAtEnd === '1') {
        setIsPlaying(false)
      } else {
        nextRef.current(true)
      }
    }
    const onError = () => {
      if (!a.getAttribute('src')) return
      setIsPlaying(false)
      notify('Аудио бор нашуд. Пайвасти интернетро санҷед.', 'error')
    }
    a.addEventListener('timeupdate', onTime)
    a.addEventListener('loadedmetadata', onDur)
    a.addEventListener('durationchange', onDur)
    a.addEventListener('play', onPlay)
    a.addEventListener('playing', onPlay)
    a.addEventListener('pause', onPause)
    a.addEventListener('ended', onEnded)
    a.addEventListener('error', onError)
    return () => {
      a.removeEventListener('timeupdate', onTime)
      a.removeEventListener('loadedmetadata', onDur)
      a.removeEventListener('durationchange', onDur)
      a.removeEventListener('play', onPlay)
      a.removeEventListener('playing', onPlay)
      a.removeEventListener('pause', onPause)
      a.removeEventListener('ended', onEnded)
      a.removeEventListener('error', onError)
    }
  }, [notify])

  // ── Media Session: плеери система (экрани қулф, огоҳиномаҳо, гӯшмонак) ──
  const hasMS = typeof navigator !== 'undefined' && 'mediaSession' in navigator
  const book = session?.book

  useEffect(() => {
    if (!hasMS) return
    if (!track || !book) { navigator.mediaSession.metadata = null; return }
    const cover = book.cover && !String(book.cover).startsWith('/api/placeholder') ? book.cover : null
    const artwork = cover
      ? ['96x96', '192x192', '256x256', '384x384', '512x512'].map(sizes => ({ src: cover, sizes }))
      : [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: track.title || book.title || 'Хирад',
        artist: [book.author, book.narrator && `Сапти овоз: ${book.narrator}`].filter(Boolean).join(' · ') || 'Хирад',
        album: book.title ? `${book.title} · Хирад` : 'Хирад',
        artwork
      })
    } catch (e) {
      console.warn('MediaMetadata:', e)
    }
  }, [hasMS, track, book])

  const handlers = useRef({})
  handlers.current = {
    play: () => audioRef.current?.play().catch(() => {}),
    pause: () => audioRef.current?.pause(),
    stop: close,
    previoustrack: prev,
    nexttrack: () => next(false),
    seekbackward: (d) => skip(-(d?.seekOffset || 10)),
    seekforward: (d) => skip(d?.seekOffset || 10),
    seekto: (d) => {
      const a = audioRef.current
      if (!a || d?.seekTime == null) return
      if (d.fastSeek && 'fastSeek' in a) a.fastSeek(d.seekTime)
      else seek(d.seekTime)
    }
  }
  useEffect(() => {
    if (!hasMS) return
    const ms = navigator.mediaSession
    const names = Object.keys(handlers.current)
    names.forEach(name => {
      try { ms.setActionHandler(name, (d) => handlers.current[name]?.(d)) } catch { /* дастгирӣ намешавад */ }
    })
    return () => names.forEach(name => { try { ms.setActionHandler(name, null) } catch { /* ignore */ } })
  }, [hasMS])

  useEffect(() => {
    if (!hasMS) return
    navigator.mediaSession.playbackState = track ? (isPlaying ? 'playing' : 'paused') : 'none'
  }, [hasMS, isPlaying, track])

  const lastSync = useRef(0)
  useEffect(() => {
    if (!hasMS || !navigator.mediaSession.setPositionState) return
    const a = audioRef.current
    if (!a || !isFinite(duration) || duration <= 0) return
    const now = Date.now()
    if (now - lastSync.current < 900 && isPlaying) return
    lastSync.current = now
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: a.playbackRate || 1,
        position: Math.min(Math.max(0, currentTime), duration)
      })
    } catch { /* ignore */ }
  }, [hasMS, currentTime, duration, isPlaying])

  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  const value = useMemo(() => ({
    audioRef,
    book,
    tracks: session?.tracks || [],
    purchased: !!session?.purchased,
    track,
    isPlaying,
    currentTime,
    duration,
    isRepeatOne,
    notice,
    playTrack,
    updateSession,
    goTo,
    toggle,
    seek,
    skip,
    prev,
    next,
    close,
    notify,
    isUnlocked,
    setRepeatOne: setIsRepeatOne
  }), [book, session, track, isPlaying, currentTime, duration, isRepeatOne, notice, playTrack, updateSession, goTo, toggle, seek, skip, prev, next, close, notify, isUnlocked])

  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>
}
