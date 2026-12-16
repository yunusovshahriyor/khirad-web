import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { addContactMessage } from '../firebase/services/contactService'
import { tapHaptic } from '../haptics'
import '../styles/MobileHome.css'
import '../styles/MobileContact.css'

// «Тамос бо мо»: амалҳои зуд (занг, почта, харита) ва формаи паём

const PHONE = '+992902550290'
const PHONE_LABEL = '+992 902 55 02 90'
const EMAIL = 'info@khirad.tj'
const ADDRESS_LINES = ['ш. Душанбе, кӯчаи Шамси 4Б', 'Ҷумҳурии Тоҷикистон, 734064']
const MAP_URL = `https://yandex.ru/maps/?text=${encodeURIComponent('Душанбе, улица Шамси, 4Б')}`

const TOPICS = ['Савол', 'Пешниҳод', 'Хатогӣ дар барнома', 'Пардохт', 'Дигар']
const MAX_MESSAGE = 1000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const svg = (children) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)

const Icon = {
  back: svg(<path d="m15 18-6-6 6-6" />),
  phone: svg(<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>),
  pin: svg(<><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></>),
  send: svg(<><path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /></>),
  check: svg(<path d="M20 6 9 17l-5-5" />),
  chevron: svg(<path d="m9 6 6 6-6 6" />)
}

const emptyForm = { name: '', email: '', topic: '', subject: '', message: '' }

const MobileContact = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState(emptyForm)
  const [touched, setTouched] = useState({})
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState(null) // 'success' | 'error'

  // Ном ва почтаи корбари воридшударо пешакӣ пур мекунем
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) return
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.displayName || '',
        email: prev.email || user.email || ''
      }))
    })
    return () => unsubscribe()
  }, [])

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))
  const blur = (key) => () => setTouched((prev) => ({ ...prev, [key]: true }))

  const errors = {
    name: !form.name.trim() ? 'Номи худро нависед' : '',
    email: !form.email.trim() ? 'Почтаро нависед' : !EMAIL_RE.test(form.email.trim()) ? 'Почта нодуруст аст' : '',
    topic: !form.topic ? 'Мавзӯъро интихоб кунед' : '',
    message: form.message.trim().length < 5 ? 'Паёмро нависед' : ''
  }
  const valid = !Object.values(errors).some(Boolean)
  const dirty = Boolean(form.message || form.subject)

  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/profile')
  }

  const pickTopic = (topic) => {
    tapHaptic()
    setForm((prev) => ({ ...prev, topic }))
    setTouched((prev) => ({ ...prev, topic: true }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!valid) {
      setTouched({ name: true, email: true, topic: true, message: true })
      return
    }
    setSending(true)
    setStatus(null)
    try {
      const extra = form.subject.trim()
      await addContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: extra ? `${form.topic}: ${extra}` : form.topic,
        message: form.message.trim()
      })
      tapHaptic()
      setStatus('success')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error('Хатогии фиристодани паёми тамос:', err)
      setStatus('error')
    } finally {
      setSending(false)
    }
  }

  const resetForm = () => {
    setForm((prev) => ({ ...emptyForm, name: prev.name, email: prev.email }))
    setTouched({})
    setStatus(null)
  }

  const showError = (key) => touched[key] && errors[key]

  return (
    <div className="mobile-home mobile-contact">
      <header className="mc-topbar">
        <button type="button" className="mc-back" onClick={goBack} aria-label="Бозгашт">{Icon.back}</button>
        <h1>Тамос бо мо</h1>
        <span className="mc-topbar-spacer" />
      </header>

      <div className="mc-wrap">
        <p className="mc-lead">Савол, пешниҳод ё мушкиле доред? Мо ҳамеша шодем аз шумо бишнавем.</p>

        <section className="mc-quick">
          <a className="mc-quick-item" href={`tel:${PHONE}`} onClick={() => tapHaptic()}>
            <span className="mc-quick-icon" style={{ '--tone': '#48877a' }}>{Icon.phone}</span>
            <span className="mc-quick-label">Занг задан</span>
          </a>
          <a className="mc-quick-item" href={`mailto:${EMAIL}`} onClick={() => tapHaptic()}>
            <span className="mc-quick-icon" style={{ '--tone': '#c98a2e' }}>{Icon.mail}</span>
            <span className="mc-quick-label">Почта</span>
          </a>
          <a className="mc-quick-item" href={MAP_URL} target="_blank" rel="noopener noreferrer" onClick={() => tapHaptic()}>
            <span className="mc-quick-icon" style={{ '--tone': '#5b6fa8' }}>{Icon.pin}</span>
            <span className="mc-quick-label">Харита</span>
          </a>
        </section>

        <section className="mc-list">
          <a className="mc-row" href={`tel:${PHONE}`}>
            <span className="mc-row-icon">{Icon.phone}</span>
            <span className="mc-row-text"><small>Телефон</small>{PHONE_LABEL}</span>
            <span className="mc-row-go">{Icon.chevron}</span>
          </a>
          <a className="mc-row" href={`mailto:${EMAIL}`}>
            <span className="mc-row-icon">{Icon.mail}</span>
            <span className="mc-row-text"><small>Почтаи электронӣ</small>{EMAIL}</span>
            <span className="mc-row-go">{Icon.chevron}</span>
          </a>
          <a className="mc-row" href={MAP_URL} target="_blank" rel="noopener noreferrer">
            <span className="mc-row-icon">{Icon.pin}</span>
            <span className="mc-row-text"><small>Суроға</small>{ADDRESS_LINES[0]}<em>{ADDRESS_LINES[1]}</em></span>
            <span className="mc-row-go">{Icon.chevron}</span>
          </a>
        </section>

        {status === 'success' ? (
          <section className="mc-card mc-success" role="status">
            <div className="mc-success-badge">{Icon.check}</div>
            <h2>Паёми шумо фиристода шуд</h2>
            <p>Ташаккур! Мо онро мехонем ва ба почтаи <b>{form.email.trim()}</b> ҷавоб медиҳем.</p>
            <button type="button" className="mc-btn mc-btn-soft" onClick={resetForm}>Паёми дигар</button>
            <button type="button" className="mc-btn mc-btn-ghost" onClick={goBack}>Бозгашт</button>
          </section>
        ) : (
          <form className="mc-card mc-form" onSubmit={handleSubmit} noValidate {...(dirty ? { 'data-no-ptr': '' } : {})}>
            <h2>Паём нависед</h2>

            <div className="mc-field-label">Мавзӯъ</div>
            <div className="mc-topics" role="radiogroup" aria-label="Мавзӯъ">
              {TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  role="radio"
                  aria-checked={form.topic === topic}
                  className={`mc-topic ${form.topic === topic ? 'on' : ''}`}
                  onClick={() => pickTopic(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>
            {showError('topic') && <p className="mc-error">{errors.topic}</p>}

            <label className={`mc-field ${showError('name') ? 'invalid' : ''}`}>
              <span>Ном</span>
              <input
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                value={form.name}
                onChange={set('name')}
                onBlur={blur('name')}
                placeholder="Номи шумо"
              />
            </label>
            {showError('name') && <p className="mc-error">{errors.name}</p>}

            <label className={`mc-field ${showError('email') ? 'invalid' : ''}`}>
              <span>Почта</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="off"
                enterKeyHint="next"
                value={form.email}
                onChange={set('email')}
                onBlur={blur('email')}
                placeholder="name@example.com"
              />
            </label>
            {showError('email') && <p className="mc-error">{errors.email}</p>}

            <label className="mc-field">
              <span>Сарлавҳа <i>(ихтиёрӣ)</i></span>
              <input
                type="text"
                enterKeyHint="next"
                value={form.subject}
                onChange={set('subject')}
                placeholder="Масалан: китоб кушода намешавад"
              />
            </label>

            <label className={`mc-field mc-field-area ${showError('message') ? 'invalid' : ''}`}>
              <span>Паём</span>
              <textarea
                rows={5}
                maxLength={MAX_MESSAGE}
                value={form.message}
                onChange={set('message')}
                onBlur={blur('message')}
                placeholder="Паёми худро нависед…"
              />
              <small className="mc-counter">{form.message.length} / {MAX_MESSAGE}</small>
            </label>
            {showError('message') && <p className="mc-error">{errors.message}</p>}

            {status === 'error' && (
              <div className="mc-alert">Паём фиристода нашуд. Пайвастшавиро тафтиш карда, боз кӯшиш кунед.</div>
            )}

            <button type="submit" className="mc-btn mc-btn-primary" disabled={sending}>
              {sending ? <span className="mc-spinner" aria-hidden="true" /> : Icon.send}
              {sending ? 'Фиристода истодааст…' : 'Фиристодан'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

export default MobileContact
