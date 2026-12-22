import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getPaymentStatus, lastPayment } from '../lib/payments'
import useIsMobile from '../hooks/useIsMobile'
import '../styles/MobileHome.css'
import '../styles/PaymentResult.css'

// Саҳифае ки ЮKassa баъд аз пардохт корбарро ба он бармегардонад: /payment?order=<id>
const POLL_MS = 2500
const MAX_WAIT_MS = 90000

const PaymentResult = () => {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const orderId = params.get('order') || lastPayment()?.orderId || ''
  const [state, setState] = useState({ status: 'checking' })
  const started = useRef(Date.now())

  useEffect(() => {
    if (!orderId) { setState({ status: 'missing' }); return }
    let timer = 0
    let stop = false
    const check = async () => {
      try {
        const r = await getPaymentStatus(orderId)
        if (stop) return
        if (r.status === 'succeeded' || r.status === 'canceled' || r.status === 'mismatch' || r.status === 'refunded') { setState(r); return }
        setState({ ...r, status: 'pending' })
      } catch (err) {
        if (stop) return
        if (err.code === 'auth' || err.status === 401 || err.status === 404) { setState({ status: 'error', message: err.message }); return }
      }
      if (Date.now() - started.current < MAX_WAIT_MS) timer = setTimeout(check, POLL_MS)
      else setState((s) => ({ ...s, status: 'slow' }))
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) check()
      else setState({ status: 'error', message: 'Барои дидани натиҷаи пардохт ворид шавед.' })
    })
    return () => { stop = true; clearTimeout(timer); unsub() }
  }, [orderId])

  const s = state.status
  const isBook = state.kind === 'book' && state.bookId
  return (
    <div className={isMobile ? 'mobile-home pay-page pay-m' : 'pay-page'}>
      {isMobile && (
        <header className="pay-topbar">
          <span className="pay-topbar-spacer" />
          <h1>Натиҷаи пардохт</h1>
          <button type="button" className="pay-close" aria-label="Пӯшидан" onClick={() => navigate('/', { replace: true })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>
      )}
      <div className={`pay-card pay-${s}`}>
        <div className="pay-icon" aria-hidden="true">
          {s === 'succeeded' ? '✓' : s === 'refunded' ? '↩' : s === 'canceled' || s === 'error' || s === 'mismatch' ? '!' : ''}
        </div>
        {(s === 'checking' || s === 'pending') && (
          <>
            <h1>Пардохт санҷида мешавад…</h1>
            <p>Ин одатан чанд сония мегирад. Саҳифаро напӯшед.</p>
          </>
        )}
        {s === 'succeeded' && (
          <>
            <h1>Пардохт қабул шуд</h1>
            <p>
              {isBook
                ? <>«{state.bookName || 'Китоб'}» акнун дар китобхонаи шумост — дар сайт ва барнома.</>
                : <>Обунаи шумо фаъол шуд. Ҳамаи китобҳо барои шумо кушодаанд.</>}
            </p>
            <button type="button" className="pay-btn" onClick={() => navigate(isBook ? `/book/${state.bookId}` : '/my-books', { replace: true })}>
              {isBook ? 'Кушодани китоб' : 'Ба китобҳои ман'}
            </button>
          </>
        )}
        {s === 'refunded' && (
          <>
            <h1>Пул баргардонида шуд</h1>
            <p>Маблағи ин пардохт ба корти шумо баргардонида шуд{isBook ? ', ва дастрасӣ ба китоб баста шуд' : ''}.</p>
            <Link className="pay-btn" to="/">Ба саҳифаи асосӣ</Link>
          </>
        )}
        {s === 'canceled' && (
          <>
            <h1>Пардохт анҷом наёфт</h1>
            <p>Маблағ гирифта нашуд. Метавонед боз кӯшиш кунед ё тарзи дигари пардохтро интихоб кунед.</p>
            <button type="button" className="pay-btn" onClick={() => navigate(isBook ? `/book/${state.bookId}?buy=1` : '/subscription', { replace: true })}>
              Боз кӯшиш кардан
            </button>
          </>
        )}
        {(s === 'slow' || s === 'mismatch') && (
          <>
            <h1>Пардохт ҳанӯз тасдиқ нашудааст</h1>
            <p>Агар маблағ аз корт гирифта шуда бошад, дастрасӣ худ ба худ дар чанд дақиқа кушода мешавад. Агар нашавад, ба мо нависед ва рақами фармоишро гӯед:</p>
            <code className="pay-order">{orderId}</code>
            <Link className="pay-btn ghost" to="/contact">Тамос бо мо</Link>
          </>
        )}
        {(s === 'error' || s === 'missing') && (
          <>
            <h1>{s === 'missing' ? 'Пардохт ёфт нашуд' : 'Натиҷа нишон дода нашуд'}</h1>
            <p>{state.message || 'Агар пардохт карда бошед, дастрасӣ худ ба худ кушода мешавад.'}</p>
            <Link className="pay-btn" to="/">Ба саҳифаи асосӣ</Link>
          </>
        )}
      </div>
    </div>
  )
}

export default PaymentResult
