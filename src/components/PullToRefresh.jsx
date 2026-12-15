import { useEffect, useRef, useState } from 'react'
import { tapHaptic } from '../haptics'
import '../styles/PullToRefresh.css'

// Навсозии худи барнома: саҳифаро аз боло ба поён кашед.
// Логотипи «Хирад» дар доира пайдо мешавад, доира бо кашидан пур мешавад,
// ҳангоми навсозӣ логотип мисли саҳифаи китоб варақ мезанад.

const THRESHOLD = 72 // чанд пиксел кашидан лозим аст
const MAX_PULL = 120
const MIN_SPIN_MS = 900

const BLOCKERS = [
  '.stories-viewer-overlay',
  '.share-popup-overlay',
  '.purchase-popup-overlay',
  '.payment-check-popup-overlay',
  '.media-player',
  '[data-no-ptr]'
].join(',')

const RING_R = 22
const RING_LEN = 2 * Math.PI * RING_R

const PullToRefresh = ({ onRefresh }) => {
  const [pull, setPull] = useState(0)
  const [state, setState] = useState('idle') // idle | pulling | refreshing | done
  const start = useRef(null)
  const armed = useRef(false)
  const stateRef = useRef('idle')
  stateRef.current = state

  useEffect(() => {
    const onStart = (e) => {
      if (stateRef.current === 'refreshing' || e.touches.length !== 1) return
      if (window.scrollY > 0 || document.scrollingElement?.scrollTop > 0) return
      if (e.target.closest?.(BLOCKERS)) return
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, decided: false, active: false }
    }

    const onMove = (e) => {
      const s = start.current
      if (!s) return
      const dx = e.touches[0].clientX - s.x
      const dy = e.touches[0].clientY - s.y
      if (!s.decided) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        s.decided = true
        // Танҳо кашидани амудӣ ба поён, вақте ки саҳифа дар боло аст
        s.active = dy > 0 && Math.abs(dy) > Math.abs(dx) && window.scrollY <= 0
        if (!s.active) { start.current = null; return }
        setState('pulling')
      }
      if (!s.active) return
      if (dy <= 0) { setPull(0); return }
      if (e.cancelable) e.preventDefault()
      // Муқовимат: ҳар қадар дуртар, ҳамон қадар сусттар
      const distance = Math.min(MAX_PULL, dy * 0.5)
      setPull(distance)
      const nowArmed = distance >= THRESHOLD
      if (nowArmed && !armed.current) tapHaptic()
      armed.current = nowArmed
    }

    const onEnd = async () => {
      const s = start.current
      start.current = null
      if (!s?.active) return
      if (armed.current) {
        armed.current = false
        setState('refreshing')
        setPull(THRESHOLD)
        const began = Date.now()
        try { await onRefresh?.() } catch { /* холӣ */ }
        const rest = MIN_SPIN_MS - (Date.now() - began)
        if (rest > 0) await new Promise((r) => setTimeout(r, rest))
        setState('done')
        setTimeout(() => { setPull(0); setState('idle') }, 380)
      } else {
        armed.current = false
        setPull(0)
        setState('idle')
      }
    }

    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [onRefresh])

  const progress = Math.min(1, pull / THRESHOLD)
  const visible = state !== 'idle' || pull > 0
  const y = state === 'done' ? -70 : pull - 58

  return (
    <div
      className={`ptr ptr-${state} ${progress >= 1 ? 'ptr-armed' : ''}`}
      style={{
        transform: `translate3d(-50%, ${y}px, 0)`,
        opacity: visible ? Math.min(1, 0.25 + progress) : 0,
        transition: state === 'pulling' ? 'none' : undefined
      }}
      aria-hidden={!visible}
      role="status"
      aria-label={state === 'refreshing' ? 'Навсозӣ…' : undefined}
    >
      <svg className="ptr-ring" viewBox="0 0 52 52">
        <circle className="ptr-track" cx="26" cy="26" r={RING_R} />
        <circle
          className="ptr-bar"
          cx="26"
          cy="26"
          r={RING_R}
          strokeDasharray={RING_LEN}
          strokeDashoffset={state === 'refreshing' ? RING_LEN * 0.7 : RING_LEN * (1 - progress)}
        />
      </svg>
      <span className="ptr-logo" style={state === 'pulling' ? { transform: `rotate(${progress * 360}deg) scale(${0.7 + progress * 0.3})` } : undefined}>
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
      </span>
    </div>
  )
}

export default PullToRefresh
