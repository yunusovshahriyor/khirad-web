import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signInWithCustomToken } from 'firebase/auth'
import { auth } from '../firebase/config'
import { redeemAppLogin } from '../lib/payments'
import '../styles/MobileHome.css'
import '../styles/PaymentResult.css'

// /app-login#code=…&next=/book/<id>?buy=1 — барнома корбарро бо ҳамон ҳисоб ба сайт мефиристад
const safeNext = (v) => (v && /^\/(?![/\\])/.test(v) ? v : '/')

const AppLogin = () => {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const done = useRef(false)

  useEffect(() => {
    if (done.current) return
    done.current = true
    const h = new URLSearchParams(window.location.hash.slice(1))
    const code = h.get('code') || ''
    const next = safeNext(h.get('next'))
    // Рамз дар таърихи браузер намемонад
    window.history.replaceState(null, '', window.location.pathname)
    if (!code) { setError('Пайванд нодуруст аст. Аз барнома боз «Харидан»-ро пахш кунед.'); return }
    ;(async () => {
      try {
        const token = await redeemAppLogin(code)
        await signInWithCustomToken(auth, token)
        navigate(next, { replace: true })
      } catch (err) {
        setError(err.message || 'Ворид шудан нашуд.')
      }
    })()
  }, [navigate])

  return (
    <div className="mobile-home pay-page pay-m">
      <div className={`pay-card ${error ? 'pay-error' : 'pay-checking'}`}>
        <div className="pay-icon" aria-hidden="true">{error ? '!' : ''}</div>
        {error ? (
          <>
            <h1>Ворид шудан нашуд</h1>
            <p>{error}</p>
            <Link className="pay-btn" to="/" replace>Ба саҳифаи асосӣ</Link>
          </>
        ) : (
          <>
            <h1>Ворид шуда истодаем…</h1>
            <p>Бо ҳисоби шумо аз барномаи Хирад</p>
          </>
        )}
      </div>
    </div>
  )
}

export default AppLogin
