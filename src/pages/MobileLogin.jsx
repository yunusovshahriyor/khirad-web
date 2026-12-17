import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { loginUserFlexible } from '../firebase/services/authService'
import { tapHaptic } from '../haptics'
import GoogleSignInButton, { AuthDivider, useGoogleRedirectResult } from '../components/GoogleSignIn'
import '../styles/MobileHome.css'
import '../styles/MobileAuth.css'

// Экрани воридшавӣ дар телефон — ҳамон тарзи воридшавӣ (loginUserFlexible), тарроҳии нав

const svg = (children) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)

export const AuthIcon = {
  close: svg(<path d="M18 6 6 18M6 6l12 12" />),
  back: svg(<path d="m15 18-6-6 6-6" />),
  user: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  lock: svg(<><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>),
  eye: svg(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  eyeOff: svg(<><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /><path d="m3 3 18 18" /></>),
  alert: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></>)
}

// Пас аз воридшавӣ ба ҳамон ҷое бармегардем, ки корбар аз он омада буд
export const useReturnAfterAuth = () => {
  const navigate = useNavigate()
  const location = useLocation()
  return () => {
    const from = location.state?.from
    if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('/login') && !from.startsWith('/register')) {
      navigate(from, { replace: true })
    } else if ((window.history.state?.idx ?? 0) > 0) {
      navigate(-1)
    } else {
      navigate('/', { replace: true })
    }
  }
}

const MobileLogin = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const goBackAfterAuth = useReturnAfterAuth()
  const googleReturn = typeof location.state?.from === 'string' ? location.state.from : ''
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(0)
  const passwordRef = useRef(null)

  const fail = (message) => {
    setError(message)
    setShake((n) => n + 1)
    if (navigator.vibrate) navigator.vibrate([12, 40, 12])
  }

  const onGoogleSuccess = () => {
    tapHaptic()
    goBackAfterAuth()
  }
  // Пас аз бозгашт аз саҳифаи Google таърихи браузер иваз шудааст, бинобар ин ба суроғаи нигоҳдошта меравем
  useGoogleRedirectResult(
    (result) => {
      tapHaptic()
      navigate(result.returnTo || '/', { replace: true })
    },
    (text) => fail(text)
  )

  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate('/', { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!identifier.trim()) return fail('Почта ё номи корбарро нависед.')
    if (!password) {
      passwordRef.current?.focus()
      return fail('Рамзро нависед.')
    }
    try {
      setLoading(true)
      await loginUserFlexible(identifier.trim(), password)
      tapHaptic()
      goBackAfterAuth()
    } catch (err) {
      console.error('Хатогии воридшавӣ:', err)
      fail(err?.message || 'Номи корбар ё рамз нодуруст аст.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mobile-home mobile-auth">
      <header className="au-topbar">
        <button type="button" className="au-close" onClick={close} aria-label="Бозгашт">{AuthIcon.back}</button>
      </header>

      <div className="au-wrap">
        <div className="au-hero">
          <img className="au-logo" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="Хирад" />
          <h1>Хуш омадед</h1>
          <p>Ба ҳисоби худ ворид шавед, то китобҳо, писанддидаҳо ва давоми хондан бо шумо бошанд.</p>
        </div>

        <div className="au-social">
          <GoogleSignInButton
            label="Бо Google ворид шавед"
            returnTo={googleReturn}
            onSuccess={onGoogleSuccess}
            onError={fail}
          />
          <AuthDivider text="ё бо почта" />
        </div>

        <form className="au-form" onSubmit={handleSubmit} noValidate data-no-ptr>
          {error && (
            <div key={shake} className="au-error" role="alert">
              {AuthIcon.alert}
              <span>{error}</span>
            </div>
          )}

          <label className="au-field">
            <span className="au-field-icon">{AuthIcon.user}</span>
            <span className="au-field-main">
              <span className="au-field-label">Почта, ном ё Telegram</span>
              <input
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck="false"
                enterKeyHint="next"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    passwordRef.current?.focus()
                  }
                }}
                placeholder="name@gmail.com"
              />
            </span>
          </label>

          <label className="au-field">
            <span className="au-field-icon">{AuthIcon.lock}</span>
            <span className="au-field-main">
              <span className="au-field-label">Рамз</span>
              <input
                ref={passwordRef}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                enterKeyHint="go"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </span>
            <button
              type="button"
              className="au-eye"
              onClick={(e) => { e.preventDefault(); setShowPassword((v) => !v) }}
              aria-label={showPassword ? 'Пинҳон кардани рамз' : 'Нишон додани рамз'}
            >
              {showPassword ? AuthIcon.eyeOff : AuthIcon.eye}
            </button>
          </label>

          <div className="au-row-end">
            <Link to="/contact" className="au-link-muted">Рамзро фаромӯш кардед?</Link>
          </div>

          <button type="submit" className="au-btn" disabled={loading}>
            {loading && <span className="au-spinner" aria-hidden="true" />}
            {loading ? 'Ворид шуда истодааст…' : 'Ворид шудан'}
          </button>
        </form>

        <p className="au-switch">
          Ҳисоб надоред?{' '}
          <Link to="/register" replace state={location.state}>Бақайдгирӣ</Link>
        </p>
      </div>
    </div>
  )
}

export default MobileLogin
