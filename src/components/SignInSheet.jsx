import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useLocation } from 'react-router-dom'
import '../styles/SignInSheet.css'

const ICONS = {
  heart: (
    <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
  ),
  bookmark: <path d="M7 3.8h10a1 1 0 0 1 1 1v15.4l-6-3.9-6 3.9V4.8a1 1 0 0 1 1-1Z" />,
  cart: (
    <>
      <path d="M3.5 4.5h2.2l2.1 10.3a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.1l1.6-6.4H6.6" />
      <circle cx="9.8" cy="19.6" r="1.2" />
      <circle cx="17" cy="19.6" r="1.2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.8 20c.9-3.6 3.8-5.6 7.2-5.6s6.3 2 7.2 5.6" />
    </>
  )
}

// Диалоги дарунсохт: «барои ин амал ворид шавед»
// Дар мобилӣ — варақаи поёнӣ, дар компютер — равзанаи марказӣ.
const SignInSheet = ({ open, onClose, title, text, icon = 'user' }) => {
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  const go = (path) => {
    onClose?.()
    navigate(path, { state: { from: location.pathname + location.search } })
  }

  return createPortal(
    <div className="ss-backdrop" onClick={onClose} role="presentation">
      <div
        className="ss-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ss-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ss-grip" aria-hidden="true" />
        <button type="button" className="ss-close" onClick={onClose} aria-label="Пӯшидан">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="ss-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {ICONS[icon] || ICONS.user}
          </svg>
        </div>
        <h2 id="ss-title" className="ss-title">{title || 'Ба ҳисоби худ ворид шавед'}</h2>
        <p className="ss-text">{text || 'Барои истифодаи ин имконият ба ҳисоби худ ворид шавед ё ҳисоби нав созед.'}</p>
        <button type="button" className="ss-btn ss-btn-primary" onClick={() => go('/login')}>Воридшавӣ</button>
        <button type="button" className="ss-btn ss-btn-secondary" onClick={() => go('/register')}>Ҳисоби нав сохтан</button>
        <button type="button" className="ss-btn ss-btn-ghost" onClick={onClose}>Ҳоло не</button>
      </div>
    </div>,
    document.body
  )
}

// Огоҳиномаи кӯтоҳ дар поёни экран (ба ҷои alert)
export const Toast = ({ toast }) => {
  if (!toast) return null
  return createPortal(
    <div className={`ss-toast ss-toast-${toast.type || 'info'}`} role="status" aria-live="polite" key={toast.id}>
      {toast.message}
    </div>,
    document.body
  )
}

export default SignInSheet
