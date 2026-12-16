import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { registerUser } from '../firebase/services/authService'
import { tapHaptic } from '../haptics'
import GoogleSignInButton, { AuthDivider, useGoogleRedirectResult } from '../components/GoogleSignIn'
import { AuthIcon, useReturnAfterAuth } from './MobileLogin'
import '../styles/MobileHome.css'
import '../styles/MobileAuth.css'

// Экрани бақайдгирӣ дар телефон — ҳамон registerUser, тарроҳии нав

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD = 6

const strengthOf = (pw) => {
  if (!pw) return 0
  let score = 0
  if (pw.length >= MIN_PASSWORD) score++
  if (pw.length >= 10) score++
  if (/[A-ZА-ЯӢӮҲҶҚҒЁ]/.test(pw) && /[a-zа-яӣӯҳҷқғё]/.test(pw)) score++
  if (/\d/.test(pw) && /[^\w\s]/.test(pw)) score++
  else if (/\d/.test(pw) || /[^\w\s]/.test(pw)) score += 0.5
  return Math.min(4, Math.max(1, Math.round(score)))
}
const STRENGTH = [null, ['Заиф', '#e0525e'], ['Миёна', '#e0a03a'], ['Хуб', '#48877a'], ['Қавӣ', '#1e4a40']]

// Хатоҳои Firebase-ро ба забони одамфаҳм табдил медиҳем
const errorText = (err) => {
  const code = err?.code || ''
  if (code === 'auth/email-already-in-use' || /аллакай/.test(err?.message || '')) return 'Ин почта аллакай ба қайд гирифта шудааст. Ворид шавед ё почтаи дигар нависед.'
  if (code === 'auth/invalid-email') return 'Почта нодуруст навишта шудааст.'
  if (code === 'auth/weak-password') return `Рамз бояд на камтар аз ${MIN_PASSWORD} аломат бошад.`
  if (code === 'auth/network-request-failed') return 'Пайвастшавӣ нест. Интернетро тафтиш кунед.'
  return 'Бақайдгирӣ нашуд. Лутфан боз кӯшиш кунед.'
}

const MobileRegister = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const goBackAfterAuth = useReturnAfterAuth()
  const googleReturn = typeof location.state?.from === 'string' ? location.state.from : ''
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [touched, setTouched] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [emailTaken, setEmailTaken] = useState(false)
  const [shake, setShake] = useState(0)
  const refs = { email: useRef(null), password: useRef(null), confirm: useRef(null) }

  const errors = {
    name: !name.trim() ? 'Номи худро нависед' : '',
    email: !email.trim() ? 'Почтаро нависед' : !EMAIL_RE.test(email.trim()) ? 'Почта нодуруст аст' : '',
    password: password.length < MIN_PASSWORD ? `Камаш ${MIN_PASSWORD} аломат` : '',
    confirm: !confirm ? 'Рамзро такрор кунед' : confirm !== password ? 'Рамзҳо мувофиқ нестанд' : ''
  }
  const show = (key) => touched[key] && errors[key]
  const strength = strengthOf(password)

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

  const next = (key) => (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      refs[key].current?.focus()
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setEmailTaken(false)
    setTouched({ name: true, email: true, password: true, confirm: true })
    const firstBad = ['name', 'email', 'password', 'confirm'].find((k) => errors[k])
    if (firstBad) return fail('Лутфан майдонҳои сурхро ислоҳ кунед.')
    try {
      setLoading(true)
      await registerUser(name.trim(), email.trim(), password, 'email')
      tapHaptic()
      goBackAfterAuth()
    } catch (err) {
      console.error('Хатогии бақайдгирӣ:', err)
      const taken = err?.code === 'auth/email-already-in-use' || /аллакай/.test(err?.message || '')
      setEmailTaken(taken)
      fail(errorText(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mobile-home mobile-auth">
      <header className="au-topbar">
        <button type="button" className="au-close" onClick={close} aria-label="Пӯшидан">{AuthIcon.close}</button>
      </header>

      <div className="au-wrap">
        <div className="au-hero au-hero-compact">
          <img className="au-logo" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="Хирад" />
          <h1>Ҳисоби нав</h1>
          <p>Як дақиқа — ва китобхонаи шумо дар ҳамаи дастгоҳҳо бо шумо мебошад.</p>
        </div>

        <div className="au-social">
          <GoogleSignInButton
            label="Бо Google сабти ном шавед"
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
              <span>
                {error}
                {emailTaken && (
                  <>
                    {' '}
                    <Link to="/login" replace state={location.state} className="au-error-link">Ворид шудан</Link>
                  </>
                )}
              </span>
            </div>
          )}

          <label className={`au-field ${show('name') ? 'invalid' : ''}`}>
            <span className="au-field-icon">{AuthIcon.user}</span>
            <span className="au-field-main">
              <span className="au-field-label">Ном</span>
              <input
                type="text"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                onKeyDown={next('email')}
                placeholder="Номи шумо"
              />
            </span>
          </label>
          {show('name') && <p className="au-hint bad">{errors.name}</p>}

          <label className={`au-field ${show('email') || emailTaken ? 'invalid' : ''}`}>
            <span className="au-field-icon">{AuthIcon.mail}</span>
            <span className="au-field-main">
              <span className="au-field-label">Почта</span>
              <input
                ref={refs.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck="false"
                enterKeyHint="next"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailTaken(false) }}
                onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                onKeyDown={next('password')}
                placeholder="name@gmail.com"
              />
            </span>
          </label>
          {show('email') && <p className="au-hint bad">{errors.email}</p>}

          <label className={`au-field ${show('password') ? 'invalid' : ''}`}>
            <span className="au-field-icon">{AuthIcon.lock}</span>
            <span className="au-field-main">
              <span className="au-field-label">Рамз</span>
              <input
                ref={refs.password}
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                enterKeyHint="next"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                onKeyDown={next('confirm')}
                placeholder={`Камаш ${MIN_PASSWORD} аломат`}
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
          {password ? (
            <div className="au-strength" aria-live="polite">
              <span className="au-strength-bars">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} style={i <= strength ? { background: STRENGTH[strength][1] } : undefined} />
                ))}
              </span>
              <span className="au-strength-label" style={{ color: STRENGTH[strength][1] }}>
                {password.length < MIN_PASSWORD ? `Камаш ${MIN_PASSWORD} аломат` : STRENGTH[strength][0]}
              </span>
            </div>
          ) : show('password') ? (
            <p className="au-hint bad">{errors.password}</p>
          ) : null}

          <label className={`au-field ${show('confirm') ? 'invalid' : ''}`}>
            <span className="au-field-icon">{AuthIcon.lock}</span>
            <span className="au-field-main">
              <span className="au-field-label">Такрори рамз</span>
              <input
                ref={refs.confirm}
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                enterKeyHint="go"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                placeholder="Рамзро бори дигар нависед"
              />
            </span>
            {confirm && confirm === password && <span className="au-match" aria-label="Мувофиқ аст">✓</span>}
          </label>
          {show('confirm') && <p className="au-hint bad">{errors.confirm}</p>}

          <button type="submit" className="au-btn" disabled={loading}>
            {loading && <span className="au-spinner" aria-hidden="true" />}
            {loading ? 'Сохта истодааст…' : 'Сохтани ҳисоб'}
          </button>
        </form>

        <p className="au-switch">
          Аллакай ҳисоб доред?{' '}
          <Link to="/login" replace state={location.state}>Ворид шудан</Link>
        </p>
      </div>
    </div>
  )
}

export default MobileRegister
