import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { getSubscription } from '../firebase/services/usersService'
import SignInSheet from '../components/SignInSheet'
import TelegramFallback from '../components/TelegramFallback'
import { openTelegram } from '../lib/telegram'
import { cardPaymentEnabled, startCardPayment } from '../lib/payments'
import '../styles/MobileHome.css'
import '../styles/Subscription.css'
import { PLANS } from '../lib/plans'
import useIsMobile from '../hooks/useIsMobile'
import { PageHead } from '../components/desk/Desk'

// Обуна: ҳамон тарифҳо ва ҳамон роҳи пардохт, ки дар барномаи Android
// (боти Telegram дархости обунаро месозад, админ онро дар панел тасдиқ мекунад)

const BOT = 'khirad_auth_bot'
const SUPPORT = 'shahriyor_yunusov'

export { PLANS }

const PERKS = [
  'Ҳамаи китобҳои пулакӣ — бе харидани ҳар кадом алоҳида',
  'Ҳам дар сайт, ҳам дар барномаи Android бо як ҳисоб',
  'Китобҳои нав ҳам фавран дастрас мешаванд'
]

const svg = (children) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)
const Icon = {
  back: svg(<path d="m15 18-6-6 6-6" />),
  check: svg(<path d="M20 6 9 17l-5-5" />),
  crown: svg(<path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5z" />),
  send: svg(<><path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /></>)
}


const fmtDate = (d) => d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' })
const fmtSmn = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))

const Subscription = () => {
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [user, setUser] = useState(undefined) // undefined — ҳанӯз маълум нест
  const [sub, setSub] = useState(null)
  const [selected, setSelected] = useState('12m')
  const [confirming, setConfirming] = useState(null)
  const [signIn, setSignIn] = useState(false)
  const [tgFallback, setTgFallback] = useState(null)
  const [cardBusy, setCardBusy] = useState(false)
  const [cardError, setCardError] = useState('')

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u || null)
      if (!u) { setSub({ active: false }); return }
      setSub(null)
      setSub(await getSubscription(u.uid))
    })
    return () => unsub()
  }, [])

  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/profile')
  }

  const plan = PLANS.find((p) => p.id === selected)
  const loading = user === undefined || sub === null

  const onContinue = () => {
    if (!user) { setSignIn(true); return }
    if (sub?.active) return
    setConfirming(plan)
  }

  const onConfirm = () => {
    const p = confirming
    setConfirming(null)
    if (!p || !user) return
    const start = `sub_${p.id}_${user.uid}`
    openTelegram(BOT, { start }, () => setTgFallback(start))
  }

  const onCardPay = async () => {
    const p = confirming
    if (!p || !user || cardBusy) return
    setCardBusy(true)
    setCardError('')
    try {
      await startCardPayment({ kind: 'sub', plan: p.id })
    } catch (err) {
      setCardBusy(false)
      setCardError(err.message || 'Саҳифаи пардохт кушода нашуд.')
    }
  }

  const onSupport = () => {
    const who = user?.email || user?.displayName || ''
    const text = `Салом! Ман ${who} дар бораи обунаи худ дар сайти Хирад савол доштам.`
    openTelegram(SUPPORT, { text })
  }

  let status = null
  if (sub?.active && sub.endDate) {
    const days = Math.max(0, Math.ceil((sub.endDate.getTime() - Date.now()) / 86400000))
    const months = PLANS.find((p) => p.id === sub.plan)?.months || 1
    const left = Math.min(1, days / (months * 30))
    status = { days, left, end: fmtDate(sub.endDate), title: PLANS.find((p) => p.id === sub.plan)?.title }
  }

  return (
    <div className={isMobile ? 'mobile-home sub-page' : 'sub-page sub-desk'}>
      {isMobile && (
        <>
      <header className="sub-topbar">
        <button type="button" className="sub-back" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <h1>Обуна</h1>
        <span className="sub-topbar-spacer" />
      </header>

      <div className="sub-wrap">
        <section className="sub-hero">
          <span className="sub-hero-icon">{Icon.crown}</span>
          <h2>Дастрасии беохир ба китобҳои пулакӣ</h2>
          <p>Бо як обуна ба ҳамаи китобҳои пулакии Хирад дастрасӣ пайдо кунед</p>
        </section>

        {loading ? (
          <div className="sub-loading" aria-label="Боргирӣ"><span /><span /><span /></div>
        ) : status ? (
          <section className="sub-active">
            <div className="sub-active-head">
              <span className="sub-active-badge">{Icon.check} Обуна фаъол</span>
              {status.title && <span className="sub-active-plan">{status.title}</span>}
            </div>
            <p className="sub-active-days"><b>{status.days}</b> рӯз то анҷом</p>
            <div className="sub-progress"><span style={{ width: `${Math.round(status.left * 100)}%` }} /></div>
            <p className="sub-active-end">То {status.end}</p>
            <p className="sub-active-text">Шумо ба ҳамаи китобҳои пулакии Хирад дастрасӣ доред</p>
            <div className="sub-active-actions">
              <button type="button" className="sub-btn" onClick={() => navigate('/books')}>Ба китобҳо</button>
              <button type="button" className="sub-btn ghost" onClick={onSupport}>{Icon.send} Тамос бо админ</button>
            </div>
          </section>
        ) : (
          <>
            <ul className="sub-perks">
              {PERKS.map((t) => <li key={t}><span>{Icon.check}</span>{t}</li>)}
            </ul>

            <div className="sub-plans-head">
              <h3>Тарифро интихоб кунед</h3>
              <span>Ҳарчи дарозтар — арзонтар</span>
            </div>

            <div className="sub-plans" role="radiogroup" aria-label="Тарифҳо">
              {PLANS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected === p.id}
                  className={`sub-plan ${selected === p.id ? 'on' : ''} ${p.best ? 'best' : ''}`}
                  onClick={() => setSelected(p.id)}
                >
                  <span className="sub-plan-radio" />
                  <span className="sub-plan-main">
                    <span className="sub-plan-title">{p.title}</span>
                    <span className="sub-plan-sub">
                      {fmtSmn(p.perMonth)} смн / моҳ
                      {p.note && <em> · {p.note}</em>}
                    </span>
                    {p.badge && <span className="sub-plan-badge">{p.badge}</span>}
                  </span>
                  <span className="sub-plan-price">
                    {p.original && <s>{p.original}</s>}
                    <b>{p.price}</b> смн
                  </span>
                </button>
              ))}
            </div>

            <button type="button" className="sub-btn sub-cta" onClick={onContinue}>
              Обуна шудан · {plan.price} смн
            </button>
            <p className="sub-fine">
              {cardPaymentEnabled()
                ? 'Пардохт бо корт (МИР, Visa, Mastercard, СБП) — обуна фавран фаъол мешавад; ё бо сомонӣ тавассути боти Хирад дар Telegram.'
                : 'Пардохт тавассути Telegram: боти Хирад маълумоти пардохтро мефиристад, пас аз тасдиқи админ обуна дар сайт ва барнома фаъол мешавад.'}
              {' '}Обуна худкор дароз намешавад. Бо обуна шудан шумо шартҳои <Link to="/oferta">оферта</Link>-ро қабул мекунед.
            </p>
            <button type="button" className="sub-link" onClick={onSupport}>Савол доред? Ба админ нависед</button>
          </>
        )}
      </div>

        </>
      )}
      {!isMobile && (
        <div className="kd kds">
          <PageHead eyebrow="Обуна" title="Ҳамаи китобҳо — бо як обуна" sub="Ба ҷои харидани ҳар китоб алоҳида, ба ҳамаи китобҳо ва аудиокитобҳои пулакии Хирад дастрасӣ пайдо кунед." />
          {loading ? (
            <div className="kds-plans">{[0, 1, 2, 3].map((i) => <div key={i} className="kd-skel" style={{ height: 260, borderRadius: 24 }} />)}</div>
          ) : status ? (
            <section className="kds-active">
              <div>
                <span className="kds-badge">{Icon.check} Обуна фаъол{status.title ? ` · ${status.title}` : ''}</span>
                <h2><b>{status.days}</b> рӯз то анҷом</h2>
                <div className="kds-progress"><span style={{ width: `${Math.round(status.left * 100)}%` }} /></div>
                <p>То {status.end}. Шумо ба ҳамаи китобҳои пулакии Хирад дастрасӣ доред — дар сайт ва дар барномаи Android.</p>
              </div>
              <div className="kds-active-actions">
                <button type="button" className="kd-btn" onClick={() => navigate('/books')}>Ба китобҳо</button>
                <button type="button" className="kd-btn ghost" onClick={onSupport}>{Icon.send} Тамос бо админ</button>
              </div>
            </section>
          ) : (
            <>
              <div className="kds-plans" role="radiogroup" aria-label="Тарифҳо">
                {PLANS.map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={selected === p.id}
                    className={`kds-plan ${selected === p.id ? 'on' : ''} ${p.best ? 'best' : ''}`} onClick={() => setSelected(p.id)}>
                    {p.badge && <span className="kds-plan-badge">{p.badge}</span>}
                    <span className="kds-plan-title">{p.title}</span>
                    <span className="kds-plan-price">{p.original && <s>{p.original}</s>}<b>{p.price}</b> смн</span>
                    <span className="kds-plan-per">{fmtSmn(p.perMonth)} смн / моҳ</span>
                    {p.note && <span className="kds-plan-note">{p.note}</span>}
                    <span className="kds-plan-pick">{selected === p.id ? <>{Icon.check} Интихоб шуд</> : 'Интихоб'}</span>
                  </button>
                ))}
              </div>
              <div className="kds-bottom">
                <ul className="kds-perks">
                  {PERKS.map((t) => <li key={t}><span>{Icon.check}</span>{t}</li>)}
                </ul>
                <div className="kds-cta">
                  <button type="button" className="kd-btn" onClick={onContinue}>Обуна шудан · {plan.price} смн</button>
                  <p>
                    {cardPaymentEnabled()
                      ? 'Пардохт бо корт (МИР, Visa, Mastercard, СБП) — обуна фавран фаъол мешавад; ё бо сомонӣ тавассути боти Хирад дар Telegram.'
                      : 'Пардохт тавассути Telegram: боти Хирад маълумоти пардохтро мефиристад, пас аз тасдиқи админ обуна дар сайт ва барнома фаъол мешавад.'}
                    {' '}Обуна худкор дароз намешавад. Бо обуна шудан шумо шартҳои <Link to="/oferta">оферта</Link>-ро қабул мекунед.
                  </p>
                  <button type="button" className="sub-link" onClick={onSupport}>Савол доред? Ба админ нависед</button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {confirming && (
        <div className="sub-dialog-back" onClick={() => setConfirming(null)}>
          <div className="sub-dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Тасдиқи обуна</h3>
            {cardPaymentEnabled() ? (
              <>
                <p>Тарифи «{confirming.title}» — {confirming.price} смн. Тарзи пардохтро интихоб кунед:</p>
                <div className="sub-pay-options">
                  <button type="button" className="sub-btn" onClick={onCardPay} disabled={cardBusy}>
                    {cardBusy ? 'Кушода мешавад…' : 'Бо корт (дар рубл, бо қурби имрӯза)'}
                  </button>
                  <button type="button" className="sub-btn ghost" onClick={onConfirm} disabled={cardBusy}>
                    Бо сомонӣ · Telegram
                  </button>
                  {cardError && <p className="sub-pay-error">{cardError}</p>}
                  <button type="button" className="sub-link" onClick={() => { setConfirming(null); setCardError('') }}>Бекор</button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Шумо тарифи «{confirming.title}»-ро ба маблағи {confirming.price} смн интихоб кардед.
                  Пас аз тасдиқ, барои пардохт бо админ дар Telegram тамос мегиред. Идома медиҳед?
                </p>
                <div className="sub-dialog-actions">
                  <button type="button" className="sub-btn ghost" onClick={() => setConfirming(null)}>Бекор</button>
                  <button type="button" className="sub-btn" onClick={onConfirm}>Идома</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <SignInSheet
        open={signIn}
        onClose={() => setSignIn(false)}
        icon="user"
        title="Барои обуна ворид шавед"
        text="Обуна ба ҳисоби шумо пайваст мешавад ва дар сайт ва барнома якхела кор мекунад."
      />

      {tgFallback && <TelegramFallback bot={BOT} start={tgFallback} onClose={() => setTgFallback(null)} />}
    </div>
  )
}

export default Subscription
