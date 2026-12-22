import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { tapHaptic } from '../haptics'
import '../styles/MobileAudioPlayer.css'
import { auth } from '../firebase/config'
import { saveCloudAudio } from '../lib/readingProgress'
import { ensureAnalyser, getAnalyser } from '../audio/analyser'

export const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2]
export const SLEEP_OPTIONS = [
  { value: 15, label: '15 дақиқа' },
  { value: 30, label: '30 дақиқа' },
  { value: 45, label: '45 дақиқа' },
  { value: 60, label: '1 соат' },
  { value: 'end', label: 'Охири боб' }
]
export const RATE_KEY = 'khirad-audio-rate'
const POS_KEY = 'khirad-audio-positions'

export const fmt = (s) => {
  if (!isFinite(s) || s < 0) s = 0
  s = Math.floor(s)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

export const parseDuration = (str) => {
  if (!str || typeof str !== 'string') return 0
  const parts = str.split(':').map(Number)
  if (parts.some(isNaN)) return 0
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

// Мавқеи охирини гӯш кардан барои ҳар китоб
export const readSavedPosition = (bookId) => {
  try { return JSON.parse(localStorage.getItem(POS_KEY) || '{}')[bookId] || null } catch { return null }
}
export const savePosition = (book, trackId, time, duration, force = false) => {
  const bookId = book?.id
  if (!bookId) return
  try {
    const all = JSON.parse(localStorage.getItem(POS_KEY) || '{}')
    all[bookId] = { trackId: String(trackId), time: Math.floor(time), at: Date.now() }
    localStorage.setItem(POS_KEY, JSON.stringify(all))
  } catch { /* ignore */ }
  saveCloudAudio(auth.currentUser?.uid, {
    bookId, trackId, time, duration, bookTitle: book.title, bookImage: book.cover || book.image
  }, force)
}

export const readSavedRate = () => {
  const r = Number(localStorage.getItem(RATE_KEY))
  return RATES.includes(r) ? r : 1
}

const Icon = {
  play: <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  prev: <><path d="M6 5v14" /><path d="M18.5 5.6v12.8a.8.8 0 0 1-1.25.66L8.6 12.66a.8.8 0 0 1 0-1.32l8.65-6.4a.8.8 0 0 1 1.25.66Z" fill="currentColor" /></>,
  next: <><path d="M18 5v14" /><path d="M5.5 5.6v12.8a.8.8 0 0 0 1.25.66l8.65-6.4a.8.8 0 0 0 0-1.32L6.75 4.94a.8.8 0 0 0-1.25.66Z" fill="currentColor" /></>,
  back: <><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.2 3.8v3.6h3.6" /></>,
  fwd: <><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.8 3.8v3.6h-3.6" /></>,
  down: <path d="m6 9 6 6 6-6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  list: <><path d="M9 6.5h11M9 12h11M9 17.5h11" /><circle cx="4.5" cy="6.5" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="17.5" r="1" fill="currentColor" /></>,
  moon: <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" />,
  repeat: <><path d="M17 2.8 20 5.8l-3 3" /><path d="M4 11.2V9.8a4 4 0 0 1 4-4h12" /><path d="M7 21.2l-3-3 3-3" /><path d="M20 12.8v1.4a4 4 0 0 1-4 4H4" /><path d="M11.6 10.4 12.8 9.6v4.8" /></>,
  lock: <><rect x="5" y="11" width="14" height="9.5" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  wave: <><path d="M5 10v4M9 7v10M13 9.5v5M17 6v12" /></>
}
const Svg = ({ name, size = 24, sw = 2 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {Icon[name]}
  </svg>
)

const SkipIcon = ({ dir }) => (
  <span className="map-skip-ic">
    <Svg name={dir === 'back' ? 'back' : 'fwd'} size={30} sw={1.8} />
    <span>10</span>
  </span>
)

// Мавҷи садо: баландии сутунҳо пешакӣ (бе тасодуф, то ҳар бор якхела бошад)
const WAVE = Array.from({ length: 34 }, (_, i) => {
  const h = 0.28 + 0.72 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43))
  return { h: h.toFixed(2), d: (-((i * 137) % 1000) / 1000 * 1.2).toFixed(2), s: (0.9 + ((i * 53) % 7) / 10).toFixed(2) }
})

// Сутунҳо → бандҳои басомад (логарифмӣ, 100 Hz…7 kHz — овози инсон ва мусиқӣ).
// Басомадҳои баланд табиатан оромтаранд, барои ҳамин онҳоро каме баланд мекунем (tilt).
const bandsFor = (an) => {
  const hz = an.context.sampleRate / an.fftSize
  const n = WAVE.length
  return Array.from({ length: n }, (_, i) => {
    const f0 = 100 * Math.pow(70, i / n)
    const f1 = 100 * Math.pow(70, (i + 1) / n)
    const lo = Math.max(1, Math.floor(f0 / hz))
    const hi = Math.max(lo, Math.min(an.frequencyBinCount - 1, Math.ceil(f1 / hz) - 1))
    return { lo, hi, tilt: 0.46 * (i / (n - 1)) }
  })
}

const Wave = ({ pct, active }) => {
  const ref = useRef(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    if (!active) { setLive(false); return }
    let raf = 0
    let data = null
    let bands = null
    const bars = () => ref.current?.children || []
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const an = getAnalyser()
      if (!an || document.hidden) return
      if (!data) { data = new Uint8Array(an.frequencyBinCount); bands = bandsFor(an); setLive(true) }
      an.getByteFrequencyData(data)
      const list = bars()
      for (let i = 0; i < list.length && i < bands.length; i++) {
        const { lo, hi, tilt } = bands[i]
        let sum = 0
        for (let k = lo; k <= hi; k++) sum += data[k]
        const v = sum / (hi - lo + 1) / 255 + tilt
        // 0.46…0.91 → 0…1 (ором — паст, баланд — пур)
        const h = Math.max(0.07, Math.min(1, (v - 0.46) / 0.45))
        list[i].style.transform = `scaleY(${h.toFixed(3)})`
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      for (const el of bars()) el.style.transform = ''
    }
  }, [active])

  return (
    <div className={`map-wave ${live ? 'live' : ''}`} ref={ref} aria-hidden="true">
      {WAVE.map((b, i) => (
        <i
          key={i}
          className={(i / WAVE.length) * 100 < pct ? 'done' : ''}
          style={{ '--h': b.h, '--d': `${b.d}s`, '--s': `${b.s}s` }}
        />
      ))}
    </div>
  )
}

const MobileAudioPlayer = ({
  audioRef,
  book,
  track,
  tracks,
  isPlaying,
  currentTime,
  duration,
  isRepeatOne,
  isTrackUnlocked,
  onToggle,
  onPrev,
  onNext,
  onSkip,
  onSeek,
  onRepeat,
  onClose,
  onSelectTrack,
  onBuffering,
  onOpenBook,
  navVisible = false
}) => {
  const [expanded, setExpanded] = useState(false)
  const [panel, setPanel] = useState(null) // 'chapters' | 'speed' | 'sleep'
  const [rate, setRate] = useState(readSavedRate)
  const [buffering, setBuffering] = useState(false)
  const [scrub, setScrub] = useState(null)
  const [sleep, setSleep] = useState(null) // { until } | { end: true }
  const [sleepLeft, setSleepLeft] = useState(0)
  const [dragY, setDragY] = useState(0)
  const [coverBroken, setCoverBroken] = useState(false)
  const dragStart = useRef(null)
  const lastSave = useRef(0)

  const total = isFinite(duration) && duration > 0 ? duration : parseDuration(track?.duration)
  const shown = scrub ?? currentTime
  const pct = total > 0 ? Math.min(100, (shown / total) * 100) : 0
  const index = tracks.findIndex(t => String(t.id) === String(track?.id))
  const cover = !coverBroken && book?.cover && !String(book.cover).startsWith('/api/placeholder') ? book.cover : null
  const onCoverError = () => setCoverBroken(true)

  // Суръат: дар ҳамаи бобҳо нигоҳ дошта мешавад
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.defaultPlaybackRate = rate
    a.playbackRate = rate
    localStorage.setItem(RATE_KEY, String(rate))
  }, [rate, audioRef, track])

  // Ҳолати боргирӣ (интизорӣ) ва нигоҳ доштани мавқеъ
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const wait = () => { setBuffering(true); onBuffering?.(true) }
    const ready = () => { setBuffering(false); onBuffering?.(false) }
    const tick = () => {
      const now = Date.now()
      if (now - lastSave.current > 4000 && a.currentTime > 3) {
        lastSave.current = now
        savePosition(book, track.id, a.currentTime, a.duration)
      }
    }
    const paused = () => { if (a.currentTime > 3) savePosition(book, track.id, a.currentTime, a.duration, true) }
    a.addEventListener('waiting', wait)
    a.addEventListener('loadstart', wait)
    a.addEventListener('playing', ready)
    a.addEventListener('canplay', ready)
    a.addEventListener('error', ready)
    a.addEventListener('timeupdate', tick)
    a.addEventListener('pause', paused)
    return () => {
      a.removeEventListener('waiting', wait)
      a.removeEventListener('loadstart', wait)
      a.removeEventListener('playing', ready)
      a.removeEventListener('canplay', ready)
      a.removeEventListener('error', ready)
      a.removeEventListener('timeupdate', tick)
      a.removeEventListener('pause', paused)
    }
  }, [audioRef, book?.id, track?.id, onBuffering])

  // Таймери хоб
  useEffect(() => {
    if (!sleep?.until) return
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((sleep.until - Date.now()) / 1000))
      setSleepLeft(left)
      if (left <= 0) {
        audioRef.current?.pause()
        setSleep(null)
      }
    }, 1000)
    setSleepLeft(Math.max(0, Math.round((sleep.until - Date.now()) / 1000)))
    return () => clearInterval(id)
  }, [sleep, audioRef])

  // «Охири боб»: дар охир таваққуф мекунад
  useEffect(() => {
    const a = audioRef.current
    if (!a || !sleep?.end) return
    const onEnd = () => setSleep(null)
    a.addEventListener('ended', onEnd)
    return () => a.removeEventListener('ended', onEnd)
  }, [sleep, audioRef])
  useEffect(() => {
    const a = audioRef.current
    if (a) a.dataset.stopAtEnd = sleep?.end ? '1' : ''
  }, [sleep, audioRef])

  // Ҳангоми плеери пурра саҳифа ҳаракат намекунад
  useEffect(() => {
    if (!expanded) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setExpanded(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [expanded])

  // Тугмаи «бозгашт»-и телефон плеерро мепӯшонад, на саҳифаро
  useEffect(() => {
    if (!expanded) return
    window.history.pushState({ ...window.history.state, khiradPlayer: true }, '')
    const onPop = () => setExpanded(false)
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (window.history.state?.khiradPlayer) window.history.back()
    }
  }, [expanded])

  const tap = (fn) => (...args) => { tapHaptic(); fn?.(...args) }

  const onTouchStart = (e) => { dragStart.current = e.touches[0].clientY }
  const onTouchMove = (e) => {
    if (dragStart.current == null) return
    setDragY(Math.max(0, e.touches[0].clientY - dragStart.current))
  }
  const onTouchEnd = () => {
    if (dragY > 110) setExpanded(false)
    setDragY(0)
    dragStart.current = null
  }

  const commitScrub = () => {
    if (scrub != null) onSeek(scrub)
    setScrub(null)
  }

  const sleepLabel = sleep?.end ? 'Охири боб' : sleep?.until ? fmt(sleepLeft) : 'Таймер'
  const playBtn = (big) => (
    <button
      type="button"
      className={`map-play ${big ? 'big' : ''} ${buffering && isPlaying ? 'loading' : ''}`}
      onClick={tap(onToggle)}
      aria-label={isPlaying ? 'Таваққуф' : 'Пахш'}
    >
      <Svg name={isPlaying ? 'pause' : 'play'} size={big ? 34 : 22} />
    </button>
  )

  const mini = (
    <div className="map-mini" role="region" aria-label="Плеер">
      <div className="map-mini-progress" style={{ width: `${pct}%` }} />
      <button type="button" className="map-mini-main" onClick={tap(() => { ensureAnalyser(audioRef.current); setExpanded(true) })} aria-label="Плеерро кушодан">
        <span className={`map-mini-cover ${isPlaying && !buffering ? 'playing' : ''}`}>
          {cover ? <img src={cover} alt="" onError={onCoverError} /> : <Svg name="wave" size={20} />}
          <span className="map-eq map-mini-eq" aria-hidden="true"><i /><i /><i /></span>
        </span>
        <span className="map-mini-text">
          <span className="map-mini-title">{track.title || book.title}</span>
          <span className="map-mini-sub">
            {buffering && isPlaying ? 'Бор мешавад…' : `${fmt(shown)} / ${fmt(total)} · ${book.title}`}
          </span>
        </span>
      </button>
      {playBtn(false)}
      <button type="button" className="map-icon-btn" onClick={tap(onNext)} aria-label="Боби навбатӣ" disabled={index >= tracks.length - 1}>
        <Svg name="next" size={22} />
      </button>
      <button type="button" className="map-icon-btn subtle" onClick={tap(onClose)} aria-label="Пӯшидан">
        <Svg name="close" size={20} />
      </button>
    </div>
  )

  const full = (
    <div className={`map-full ${isPlaying && !buffering ? 'is-playing' : ''}`} data-no-ptr onPointerDown={() => ensureAnalyser(audioRef.current)} style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}>
      {cover && <img className="map-full-bg" src={cover} alt="" aria-hidden="true" onError={onCoverError} />}
      <div className="map-aura" aria-hidden="true"><i /><i /><i /></div>
      <div className="map-full-top" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <button type="button" className="map-icon-btn glass" onClick={tap(() => setExpanded(false))} aria-label="Хурд кардан">
          <Svg name="down" size={24} />
        </button>
        <button
          type="button"
          className="map-full-top-text"
          onClick={tap(() => { setExpanded(false); onOpenBook?.() })}
          aria-label="Ба саҳифаи китоб"
        >
          <span>Аудиокитоб</span>
          <strong>{book.title}</strong>
        </button>
        <button type="button" className="map-icon-btn glass" onClick={tap(() => setPanel('chapters'))} aria-label="Бобҳо">
          <Svg name="list" size={22} />
        </button>
      </div>

      <div className="map-full-body" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        <div className={`map-art-wrap ${isPlaying ? 'playing' : ''}`}>
          <span className="map-halo" aria-hidden="true"><i /><i /></span>
          {cover && <img className="map-art-glow" src={cover} alt="" aria-hidden="true" />}
          <div className={`map-art ${isPlaying ? 'playing' : ''}`} key={track.id}>
            {cover ? <img src={cover} alt={book.title} onError={onCoverError} /> : <div className="map-art-empty">{book.title}</div>}
            <span className="map-art-shine" aria-hidden="true" />
          </div>
        </div>
        <div className="map-meta" key={`m-${track.id}`}>
          <span className="map-chapter-no">Боби {index + 1} аз {tracks.length}</span>
          <h2 className="map-title">{track.title || book.title}</h2>
          <p className="map-sub">{track.subtitle || book.author}</p>
        </div>
      </div>

      <Wave pct={pct} active={isPlaying && !buffering} />

      <div className="map-seek">
        <input
          type="range"
          min={0}
          max={total || 0}
          step={1}
          value={Math.min(shown, total || 0)}
          onChange={(e) => setScrub(Number(e.target.value))}
          onPointerUp={commitScrub}
          onTouchEnd={commitScrub}
          onKeyUp={commitScrub}
          aria-label="Мавқеи пахш"
          style={{ '--pct': `${pct}%` }}
          disabled={!total}
        />
        <div className="map-times">
          <span>{fmt(shown)}</span>
          <span>{buffering && isPlaying ? 'Бор мешавад…' : ''}</span>
          <span>-{fmt(Math.max(0, total - shown))}</span>
        </div>
      </div>

      <div className="map-controls">
        <button type="button" className="map-icon-btn lg" onClick={tap(onPrev)} aria-label="Боби қаблӣ">
          <Svg name="prev" size={28} />
        </button>
        <button type="button" className="map-icon-btn lg" onClick={tap(() => onSkip(-10))} aria-label="10 сония ба қафо">
          <SkipIcon dir="back" />
        </button>
        {playBtn(true)}
        <button type="button" className="map-icon-btn lg" onClick={tap(() => onSkip(10))} aria-label="10 сония ба пеш">
          <SkipIcon dir="fwd" />
        </button>
        <button type="button" className="map-icon-btn lg" onClick={tap(onNext)} aria-label="Боби навбатӣ" disabled={index >= tracks.length - 1}>
          <Svg name="next" size={28} />
        </button>
      </div>

      <div className="map-tools">
        <button type="button" className={`map-chip ${rate !== 1 ? 'on' : ''}`} onClick={tap(() => setPanel('speed'))}>
          <b>{rate}×</b>
          <span>Суръат</span>
        </button>
        <button type="button" className={`map-chip ${sleep ? 'on' : ''}`} onClick={tap(() => setPanel('sleep'))}>
          <Svg name="moon" size={18} sw={1.9} />
          <span>{sleepLabel}</span>
        </button>
        <button type="button" className={`map-chip ${isRepeatOne ? 'on' : ''}`} onClick={tap(onRepeat)} aria-pressed={isRepeatOne}>
          <Svg name="repeat" size={18} sw={1.9} />
          <span>Такрор</span>
        </button>
        <button type="button" className="map-chip" onClick={tap(() => setPanel('chapters'))}>
          <Svg name="list" size={18} sw={1.9} />
          <span>Бобҳо</span>
        </button>
      </div>

      {panel && (
        <div className="map-panel-backdrop" onClick={() => setPanel(null)}>
          <div className={`map-panel ${panel}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="map-panel-grip" />
            {panel === 'speed' && (
              <>
                <h3>Суръати пахш</h3>
                <div className="map-rate-grid">
                  {RATES.map(r => (
                    <button key={r} type="button" className={r === rate ? 'on' : ''} onClick={tap(() => { setRate(r); setPanel(null) })}>
                      {r}×
                    </button>
                  ))}
                </div>
              </>
            )}
            {panel === 'sleep' && (
              <>
                <h3>Таймери хоб</h3>
                <p className="map-panel-hint">Пахш баъд аз вақти интихобшуда худ ба худ қатъ мешавад.</p>
                <div className="map-option-list">
                  {SLEEP_OPTIONS.map(o => {
                    const on = o.value === 'end' ? sleep?.end : false
                    return (
                      <button
                        key={o.value}
                        type="button"
                        className={on ? 'on' : ''}
                        onClick={tap(() => {
                          setSleep(o.value === 'end' ? { end: true } : { until: Date.now() + o.value * 60000 })
                          setPanel(null)
                        })}
                      >
                        {o.label}
                      </button>
                    )
                  })}
                  {sleep && (
                    <button type="button" className="danger" onClick={tap(() => { setSleep(null); setPanel(null) })}>
                      Таймерро хомӯш кардан
                    </button>
                  )}
                </div>
              </>
            )}
            {panel === 'chapters' && (
              <>
                <h3>Бобҳо <span>{tracks.length}</span></h3>
                <ol className="map-chapters">
                  {tracks.map((t, i) => {
                    const current = i === index
                    const unlocked = isTrackUnlocked(t)
                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          className={`${current ? 'current' : ''} ${unlocked ? '' : 'locked'}`}
                          onClick={tap(() => { onSelectTrack(t); if (unlocked) setPanel(null) })}
                        >
                          <span className="map-ch-no">
                            {current && isPlaying ? <span className="map-eq"><i /><i /><i /></span> : i + 1}
                          </span>
                          <span className="map-ch-text">
                            <span className="map-ch-title">{t.title}</span>
                            {t.subtitle && <span className="map-ch-sub">{t.subtitle}</span>}
                          </span>
                          <span className="map-ch-end">
                            {unlocked ? (t.duration || '') : <Svg name="lock" size={17} sw={1.9} />}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )

  return createPortal(
    <div className={`map-root ${expanded ? 'is-expanded' : ''} ${navVisible ? 'with-nav' : ''}`}>
      {expanded ? full : mini}
    </div>,
    document.body
  )
}

export default MobileAudioPlayer
