import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RATES, SLEEP_OPTIONS, RATE_KEY, fmt, parseDuration, readSavedRate, savePosition } from './MobileAudioPlayer'
import '../styles/DesktopAudioPlayer.css'

// Плеери аудио барои компютер: панели поёнӣ бо бобҳо, суръат, таймер, садо ва тугмаҳои клавиатура
const VOL_KEY = 'khirad-audio-volume'
const readVol = () => {
  const v = Number(localStorage.getItem(VOL_KEY))
  return Number.isFinite(v) && v >= 0 && v <= 1 && localStorage.getItem(VOL_KEY) !== null ? v : 1
}

const P = {
  play: <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" /></>,
  prev: <><path d="M6 5v14" /><path d="M18.5 5.6v12.8a.8.8 0 0 1-1.25.66L8.6 12.66a.8.8 0 0 1 0-1.32l8.65-6.4a.8.8 0 0 1 1.25.66Z" fill="currentColor" /></>,
  next: <><path d="M18 5v14" /><path d="M5.5 5.6v12.8a.8.8 0 0 0 1.25.66l8.65-6.4a.8.8 0 0 0 0-1.32L6.75 4.94a.8.8 0 0 0-1.25.66Z" fill="currentColor" /></>,
  back: <><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" /><path d="M4.2 3.8v3.6h3.6" /></>,
  fwd: <><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.8 3.8v3.6h-3.6" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  list: <><path d="M9 6.5h11M9 12h11M9 17.5h11" /><circle cx="4.5" cy="6.5" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="17.5" r="1" fill="currentColor" /></>,
  moon: <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" />,
  repeat: <><path d="M17 2.8 20 5.8l-3 3" /><path d="M4 11.2V9.8a4 4 0 0 1 4-4h12" /><path d="M7 21.2l-3-3 3-3" /><path d="M20 12.8v1.4a4 4 0 0 1-4 4H4" /><path d="M11.6 10.4 12.8 9.6v4.8" /></>,
  lock: <><rect x="5" y="11" width="14" height="9.5" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  vol: <><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></>,
  volLow: <><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></>,
  mute: <><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" /><path d="m16 9 5 6M21 9l-5 6" /></>,
  book: <path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z" />,
  key: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>
}
const I = ({ n, s = 20, w = 2 }) => (
  <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
)
const Skip = ({ dir }) => (
  <span className="dap-skip"><I n={dir} s={26} w={1.8} /><b>10</b></span>
)

const DesktopAudioPlayer = ({
  audioRef, book, track, tracks, isPlaying, currentTime, duration, isRepeatOne,
  isTrackUnlocked, onToggle, onPrev, onNext, onSkip, onSeek, onRepeat, onClose, onSelectTrack, onOpenBook
}) => {
  const [panel, setPanel] = useState(null) // 'chapters' | 'speed' | 'sleep' | 'keys'
  const [rate, setRate] = useState(readSavedRate)
  const [vol, setVol] = useState(readVol)
  const [muted, setMuted] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [scrub, setScrub] = useState(null)
  const [hover, setHover] = useState(null) // { x, t }
  const [sleep, setSleep] = useState(null)
  const [sleepLeft, setSleepLeft] = useState(0)
  const [coverBroken, setCoverBroken] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const lastSave = useRef(0)
  const rootRef = useRef(null)
  const listRef = useRef(null)

  const total = isFinite(duration) && duration > 0 ? duration : parseDuration(track?.duration)
  const shown = scrub ?? currentTime
  const pct = total > 0 ? Math.min(100, (shown / total) * 100) : 0
  const index = tracks.findIndex((t) => String(t.id) === String(track?.id))
  const cover = !coverBroken && book?.cover && !String(book.cover).startsWith('/api/placeholder') ? book.cover : null
  const loading = buffering && isPlaying

  useEffect(() => { setCoverBroken(false) }, [book?.id])

  // Суръат ва садо
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.defaultPlaybackRate = rate
    a.playbackRate = rate
    localStorage.setItem(RATE_KEY, String(rate))
  }, [rate, audioRef, track])
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.volume = vol
    a.muted = muted
    localStorage.setItem(VOL_KEY, String(vol))
  }, [vol, muted, audioRef, track])

  // Боргирӣ ва нигоҳ доштани мавқеи гӯш кардан
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    const wait = () => setBuffering(true)
    const ready = () => setBuffering(false)
    const tick = () => {
      const now = Date.now()
      if (now - lastSave.current > 4000 && a.currentTime > 3) {
        lastSave.current = now
        savePosition(book, track.id, a.currentTime, a.duration)
      }
    }
    const paused = () => { if (a.currentTime > 3) savePosition(book, track.id, a.currentTime, a.duration, true) }
    const evs = [['waiting', wait], ['loadstart', wait], ['playing', ready], ['canplay', ready], ['error', ready], ['timeupdate', tick], ['pause', paused]]
    evs.forEach(([e, f]) => a.addEventListener(e, f))
    return () => evs.forEach(([e, f]) => a.removeEventListener(e, f))
  }, [audioRef, book?.id, track?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Таймери хоб
  useEffect(() => {
    if (!sleep?.until) return
    const tickSleep = () => {
      const left = Math.max(0, Math.round((sleep.until - Date.now()) / 1000))
      setSleepLeft(left)
      if (left <= 0) { audioRef.current?.pause(); setSleep(null) }
    }
    tickSleep()
    const id = setInterval(tickSleep, 1000)
    return () => clearInterval(id)
  }, [sleep, audioRef])
  useEffect(() => {
    const a = audioRef.current
    if (!a) return
    a.dataset.stopAtEnd = sleep?.end ? '1' : ''
    if (!sleep?.end) return
    const onEnd = () => setSleep(null)
    a.addEventListener('ended', onEnd)
    return () => a.removeEventListener('ended', onEnd)
  }, [sleep, audioRef])

  // Клавиатура: Space — пахш/таваққуф, ← → — 10 сония, M — садо, Esc — пӯшидани панел
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && panel) { setPanel(null); return }
      const t = e.target
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.code === 'Space' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); onToggle() }
      else if (e.key === 'ArrowLeft' && e.shiftKey) { e.preventDefault(); onSkip(-10) }
      else if (e.key === 'ArrowRight' && e.shiftKey) { e.preventDefault(); onSkip(10) }
      else if (e.key === 'm' || e.key === 'M' || e.key === 'ь' || e.key === 'Ь') setMuted((m) => !m)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [panel, onToggle, onSkip])

  // Клик берун аз панел онро мепӯшонад
  useEffect(() => {
    if (!panel) return
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setPanel(null) }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [panel])

  // Боби ҳозира дар рӯйхат намоён бошад
  useEffect(() => {
    if (panel !== 'chapters') return
    listRef.current?.querySelector('.cur')?.scrollIntoView({ block: 'center' })
  }, [panel])

  // Барои он ки панел поёни саҳифаро напӯшонад
  useEffect(() => {
    document.body.classList.add('dap-on')
    return () => document.body.classList.remove('dap-on')
  }, [])

  const toggle = (p) => setPanel((cur) => (cur === p ? null : p))
  const commit = () => { if (scrub != null) onSeek(scrub); setScrub(null) }
  const onHover = (e) => {
    if (!total) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(r.width, e.clientX - r.left))
    setHover({ x, t: (x / r.width) * total })
  }
  const close = () => { setLeaving(true); setTimeout(onClose, 220) }
  const sleepLabel = sleep?.end ? 'Охири боб' : sleep?.until ? fmt(sleepLeft) : null
  const volIcon = muted || vol === 0 ? 'mute' : vol < 0.5 ? 'volLow' : 'vol'

  return createPortal(
    <div className={`dap ${leaving ? 'out' : ''} ${isPlaying && !buffering ? 'playing' : ''}`} ref={rootRef} role="region" aria-label="Плеери аудио">
      {panel && (
        <div className={`dap-pop ${panel}`} role="dialog" aria-label={panel === 'chapters' ? 'Бобҳо' : panel === 'speed' ? 'Суръат' : panel === 'sleep' ? 'Таймери хоб' : 'Тугмаҳо'}>
          {panel === 'chapters' && (
            <>
              <header><h3>Бобҳо</h3><span>{index + 1} аз {tracks.length}</span></header>
              <ol ref={listRef}>
                {tracks.map((t, i) => {
                  const cur = i === index
                  const open = isTrackUnlocked(t)
                  return (
                    <li key={t.id}>
                      <button type="button" className={`${cur ? 'cur' : ''} ${open ? '' : 'locked'}`} onClick={() => { onSelectTrack(t); if (open) setPanel(null) }}>
                        <span className="dap-n">{cur && isPlaying ? <span className="dap-eq"><i /><i /><i /></span> : String(i + 1).padStart(2, '0')}</span>
                        <span className="dap-ct"><b>{t.title}</b>{t.subtitle && <small>{t.subtitle}</small>}</span>
                        <span className="dap-d">{open ? (t.duration || '') : <I n="lock" s={16} />}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </>
          )}
          {panel === 'speed' && (
            <>
              <header><h3>Суръати пахш</h3></header>
              <div className="dap-rates">
                {RATES.map((r) => <button key={r} type="button" className={r === rate ? 'on' : ''} onClick={() => { setRate(r); setPanel(null) }}>{r}×</button>)}
              </div>
            </>
          )}
          {panel === 'sleep' && (
            <>
              <header><h3>Таймери хоб</h3></header>
              <p>Пахш баъд аз вақти интихобшуда худ ба худ қатъ мешавад.</p>
              <div className="dap-opts">
                {SLEEP_OPTIONS.map((o) => (
                  <button key={o.value} type="button" className={o.value === 'end' && sleep?.end ? 'on' : ''}
                    onClick={() => { setSleep(o.value === 'end' ? { end: true } : { until: Date.now() + o.value * 60000 }); setPanel(null) }}>{o.label}</button>
                ))}
                {sleep && <button type="button" className="off" onClick={() => { setSleep(null); setPanel(null) }}>Хомӯш кардан</button>}
              </div>
            </>
          )}
          {panel === 'keys' && (
            <>
              <header><h3>Тугмаҳои клавиатура</h3></header>
              <dl className="dap-keys">
                <dt><kbd>Space</kbd></dt><dd>Пахш / таваққуф</dd>
                <dt><kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd></dt><dd>10 сония ба қафо / пеш</dd>
                <dt><kbd>M</kbd></dt><dd>Хомӯш / равшан кардани садо</dd>
                <dt><kbd>Esc</kbd></dt><dd>Пӯшидани панел</dd>
              </dl>
            </>
          )}
        </div>
      )}

      <div className="dap-bar">
        <button type="button" className="dap-now" onClick={onOpenBook} title="Ба саҳифаи китоб">
          <span className="dap-cv" key={book.id}>
            {cover ? <img src={cover} alt="" onError={() => setCoverBroken(true)} /> : <I n="book" s={22} />}
            <span className="dap-cv-eq" aria-hidden="true"><i /><i /><i /><i /></span>
          </span>
          <span className="dap-meta" key={track.id}>
            <b>{track.title || book.title}</b>
            <small>{loading ? 'Бор мешавад…' : `${book.title}${tracks.length > 1 ? ` · боби ${index + 1} аз ${tracks.length}` : ''}`}</small>
          </span>
        </button>

        <div className="dap-center">
          <div className="dap-ctrls">
            <button type="button" className="dap-ib" onClick={onPrev} disabled={index <= 0 && currentTime < 3} title="Боби қаблӣ"><I n="prev" s={20} /></button>
            <button type="button" className="dap-ib" onClick={() => onSkip(-10)} title="10 сония ба қафо (Shift + ←)"><Skip dir="back" /></button>
            <button type="button" className={`dap-play ${loading ? 'loading' : ''}`} onClick={onToggle} title={isPlaying ? 'Таваққуф (Space)' : 'Пахш (Space)'} aria-label={isPlaying ? 'Таваққуф' : 'Пахш'}>
              <span className="dap-play-ic" key={isPlaying ? 'pa' : 'pl'}><I n={isPlaying ? 'pause' : 'play'} s={24} /></span>
            </button>
            <button type="button" className="dap-ib" onClick={() => onSkip(10)} title="10 сония ба пеш (Shift + →)"><Skip dir="fwd" /></button>
            <button type="button" className="dap-ib" onClick={onNext} disabled={index >= tracks.length - 1} title="Боби навбатӣ"><I n="next" s={20} /></button>
          </div>
          <div className="dap-seek">
            <span className="dap-t">{fmt(shown)}</span>
            <div className="dap-track" onMouseMove={onHover} onMouseLeave={() => setHover(null)}>
              <input type="range" min={0} max={total || 0} step={1} value={Math.min(shown, total || 0)} disabled={!total}
                onChange={(e) => setScrub(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit}
                aria-label="Мавқеи пахш" aria-valuetext={`${fmt(shown)} аз ${fmt(total)}`} style={{ '--pct': `${pct}%` }} />
              {hover && <span className="dap-tip" style={{ left: hover.x }}>{fmt(hover.t)}</span>}
            </div>
            <span className="dap-t">-{fmt(Math.max(0, total - shown))}</span>
          </div>
        </div>

        <div className="dap-tools">
          <button type="button" className={`dap-chip ${rate !== 1 ? 'on' : ''} ${panel === 'speed' ? 'open' : ''}`} onClick={() => toggle('speed')} title="Суръати пахш"><b>{rate}×</b></button>
          <button type="button" className={`dap-ib sm ${sleep ? 'on' : ''} ${panel === 'sleep' ? 'open' : ''}`} onClick={() => toggle('sleep')} title="Таймери хоб">
            <I n="moon" s={18} w={1.9} />{sleepLabel && <em>{sleepLabel}</em>}
          </button>
          <button type="button" className={`dap-ib sm ${isRepeatOne ? 'on' : ''}`} onClick={onRepeat} aria-pressed={isRepeatOne} title={isRepeatOne ? 'Такрори боб: фаъол' : 'Такрори боб'}><I n="repeat" s={18} w={1.9} /></button>
          {tracks.length > 1 && (
            <button type="button" className={`dap-ib sm ${panel === 'chapters' ? 'open' : ''}`} onClick={() => toggle('chapters')} title="Бобҳо"><I n="list" s={19} w={1.9} /></button>
          )}
          <div className="dap-vol">
            <button type="button" className="dap-ib sm" onClick={() => setMuted((m) => !m)} title={muted ? 'Садоро равшан кардан (M)' : 'Хомӯш кардан (M)'}><I n={volIcon} s={19} w={1.9} /></button>
            <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : vol} aria-label="Баландии садо"
              onChange={(e) => { setVol(Number(e.target.value)); setMuted(false) }} style={{ '--pct': `${(muted ? 0 : vol) * 100}%` }} />
          </div>
          <button type="button" className={`dap-ib sm hide-s ${panel === 'keys' ? 'open' : ''}`} onClick={() => toggle('keys')} title="Тугмаҳои клавиатура"><I n="key" s={18} w={1.8} /></button>
          <span className="dap-sep" />
          <button type="button" className="dap-ib sm" onClick={close} title="Пӯшидани плеер"><I n="close" s={18} /></button>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default DesktopAudioPlayer
