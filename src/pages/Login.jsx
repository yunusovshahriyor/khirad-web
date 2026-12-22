import AuthAside from '../components/desk/AuthAside'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../styles/Auth.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileLogin from './MobileLogin'
import GoogleSignInButton, { AuthDivider, useGoogleRedirectResult } from '../components/GoogleSignIn'
import { loginUserFlexible } from '../firebase/services/authService'

const DesktopLogin = () => {
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('') // Email, Telegram Username ё NameUser
  const [passwordUser, setPasswordUser] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  useGoogleRedirectResult(
    (result) => navigate(result.returnTo || '/', { replace: true }),
    (text) => setError(text)
  )

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!identifier || !passwordUser) {
      setError('Лутфан Email, Telegram Username ё Ном ва паролро ворид кунед.')
      return
    }

    try {
      setLoading(true)
      await loginUserFlexible(identifier, passwordUser)
      navigate('/')
    } catch (err) {
      console.error('Хатогии воридшавӣ:', err)
      setError(err.message || 'Номи корбар ё парол нодуруст аст.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <AuthAside title="Хуш омадед ба Хирад" text="Ворид шавед, то китобҳои харидашуда, писандида ва ҷои мутолиаатон ҳамеша бо шумо бошанд." />
      <div className="auth-card">
        <div style={{ textAlign: 'center', marginBottom: '8px' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#48877A" strokeWidth="2" style={{ marginBottom: '16px' }}>
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
        </div>
        <h1 className="auth-title">Воридшавӣ</h1>
        <p className="auth-subtitle">Воридшави ба саҳифаи шахсии худ</p>

        {error && <div className="auth-error">{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
          <GoogleSignInButton label="Бо Google ворид шавед" onSuccess={() => navigate('/')} onError={setError} />
          <AuthDivider text="ё бо почта" />
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label className="auth-label" htmlFor="identifier">
              Email, Telegram Username ё Ном
            </label>
            <div style={{ position: 'relative' }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9ca3af"
                strokeWidth="2"
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  pointerEvents: 'none'
                }}
              >
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              <input
                id="identifier"
                type="text"
                className="auth-input"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="user@gmail.com, user_name, Номи шумо"
                style={{ paddingLeft: '44px' }}
                required
              />
            </div>
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="passwordUser">
              Рамз
            </label>
            <div style={{ position: 'relative' }}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#9ca3af"
                strokeWidth="2"
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  pointerEvents: 'none',
                  zIndex: 1
                }}
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              <input
                id="passwordUser"
                type={showPassword ? 'text' : 'password'}
                className="auth-input"
                value={passwordUser}
                onChange={(e) => setPasswordUser(e.target.value)}
                placeholder="••••••••"
                style={{ paddingLeft: '44px', paddingRight: '48px' }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  transition: 'color 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.color = '#48877A'}
                onMouseLeave={(e) => e.target.style.color = '#6b7280'}
              >
                {showPassword ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button className="auth-button" type="submit" disabled={loading}>
            {loading ? (
              <>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  style={{ animation: 'spin 1s linear infinite' }}
                >
                  <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="32">
                    <animate attributeName="stroke-dasharray" dur="2s" values="0 32;16 16;0 32;0 32" repeatCount="indefinite" />
                    <animate attributeName="stroke-dashoffset" dur="2s" values="0;-16;-32;-32" repeatCount="indefinite" />
                  </circle>
                </svg>
                Дар ҳоли воридшавӣ...
              </>
            ) : (
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                  <polyline points="10 17 15 12 10 7"></polyline>
                  <line x1="15" y1="12" x2="3" y2="12"></line>
                </svg>
                Ворид шудан
              </>
            )}
          </button>
        </form>

        <div className="auth-footer">
          Ҳанӯз аз қайд нагузаштаед?{' '}
          <Link to="/register" className="auth-link">
            Аз қайд гузаштан
          </Link>
        </div>
      </div>
    </div>
  )
}

const Login = () => (useIsMobile() ? <MobileLogin /> : <DesktopLogin />)

export default Login


