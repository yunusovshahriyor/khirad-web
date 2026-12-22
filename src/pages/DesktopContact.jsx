import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import { addContactMessage } from '../firebase/services/contactService'
import { openTelegram } from '../lib/telegram'
import { PageHead, Ico } from '../components/desk/Desk'

// «Тамос бо мо» барои компютер (ҳамон маълумот ва формаи версияи мобилӣ)
const PHONE = '+992902550290'
const PHONE_LABEL = '+992 902 55 02 90'
const EMAIL = 'info@khirad.tj'
const ADDRESS = ['ш. Душанбе, кӯчаи Шамси 4Б', 'Ҷумҳурии Тоҷикистон, 734064']
const MAP_URL = `https://yandex.ru/maps/?text=${encodeURIComponent('Душанбе, улица Шамси, 4Б')}`
const TOPICS = ['Савол', 'Пешниҳод', 'Хатогӣ дар барнома', 'Пардохт', 'Дигар']
const MAX = 1000
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMPTY = { name: '', email: '', topic: '', subject: '', message: '' }

const DesktopContact = () => {
  const [form, setForm] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState(null)

  useEffect(() => onAuthStateChanged(auth, (u) => {
    if (u) setForm((p) => ({ ...p, name: p.name || u.displayName || '', email: p.email || u.email || '' }))
  }), [])

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }))
  const blur = (k) => () => setTouched((p) => ({ ...p, [k]: true }))
  const errors = {
    name: !form.name.trim() ? 'Номи худро нависед' : '',
    email: !form.email.trim() ? 'Почтаро нависед' : !EMAIL_RE.test(form.email.trim()) ? 'Почта нодуруст аст' : '',
    topic: !form.topic ? 'Мавзӯъро интихоб кунед' : '',
    message: form.message.trim().length < 5 ? 'Паёмро нависед' : ''
  }
  const valid = !Object.values(errors).some(Boolean)
  const err = (k) => touched[k] && errors[k]

  const submit = async (e) => {
    e.preventDefault()
    if (!valid) { setTouched({ name: true, email: true, topic: true, message: true }); return }
    setSending(true); setStatus(null)
    try {
      const extra = form.subject.trim()
      await addContactMessage({ name: form.name.trim(), email: form.email.trim(), subject: extra ? `${form.topic}: ${extra}` : form.topic, message: form.message.trim() })
      setStatus('success')
    } catch (er) {
      console.error('Хатогии фиристодани паёми тамос:', er)
      setStatus('error')
    } finally {
      setSending(false)
    }
  }

  const ways = [
    { icon: 'tg', title: 'Telegram', text: 'Зудтарин роҳи тамос — @shahriyor_yunusov', action: () => openTelegram('shahriyor_yunusov'), label: 'Навиштан' },
    { icon: 'mail', title: 'Почта', text: EMAIL, href: `mailto:${EMAIL}`, label: 'Навиштан' },
    { icon: 'phone', title: 'Телефон', text: PHONE_LABEL, href: `tel:${PHONE}`, label: 'Занг задан' },
    { icon: 'pin', title: 'Суроға', text: `${ADDRESS[0]}, ${ADDRESS[1]}`, href: MAP_URL, label: 'Дар харита', ext: true }
  ]

  return (
    <div className="kd kdt">
      <PageHead eyebrow="Тамос" title="Мо ҳамеша шодем аз шумо бишнавем" sub="Савол дар бораи харид, обуна ё барнома доред, ё пешниҳоди китоб? Нависед — ҳар паёмро мехонем." />
      <div className="kdt-grid">
        <aside className="kdt-ways">
          {ways.map((w) => {
            const inner = (<><span className="kdt-ic"><Ico n={w.icon} /></span><div><h3>{w.title}</h3><p>{w.text}</p></div><span className="kdt-go">{w.label} →</span></>)
            return w.href
              ? <a key={w.title} className="kdt-way" href={w.href} {...(w.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inner}</a>
              : <button key={w.title} type="button" className="kdt-way" onClick={w.action}>{inner}</button>
          })}
        </aside>

        <section className="kd-panel kdt-form">
          {status === 'success' ? (
            <div className="kdt-done">
              <span className="kd-empty-ic"><Ico n="check" /></span>
              <h2>Паём фиристода шуд</h2>
              <p>Ташаккур! Ба {form.email} ҷавоб медиҳем.</p>
              <button type="button" className="kd-btn ghost" onClick={() => { setForm((p) => ({ ...EMPTY, name: p.name, email: p.email })); setTouched({}); setStatus(null) }}>Паёми дигар</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2>Паём нависед</h2>
              <div className="kdt-two">
                <div className="kd-field">
                  <label htmlFor="kc-name">Ном</label>
                  <input id="kc-name" value={form.name} onChange={set('name')} onBlur={blur('name')} placeholder="Номи шумо" autoComplete="name" />
                  {err('name') && <small className="kdt-err">{errors.name}</small>}
                </div>
                <div className="kd-field">
                  <label htmlFor="kc-mail">Почта</label>
                  <input id="kc-mail" type="email" value={form.email} onChange={set('email')} onBlur={blur('email')} placeholder="name@example.com" autoComplete="email" />
                  {err('email') && <small className="kdt-err">{errors.email}</small>}
                </div>
              </div>
              <div className="kd-field">
                <label>Мавзӯъ</label>
                <div className="kd-chips">
                  {TOPICS.map((t) => <button key={t} type="button" className={`kd-chip ${form.topic === t ? 'on' : ''}`} onClick={() => { setForm((p) => ({ ...p, topic: t })); setTouched((p) => ({ ...p, topic: true })) }}>{t}</button>)}
                </div>
                {err('topic') && <small className="kdt-err">{errors.topic}</small>}
              </div>
              <div className="kd-field">
                <label htmlFor="kc-sub">Сарлавҳа <span>(ихтиёрӣ)</span></label>
                <input id="kc-sub" value={form.subject} onChange={set('subject')} placeholder="Масалан: китоб кушода намешавад" maxLength={120} />
              </div>
              <div className="kd-field">
                <label htmlFor="kc-msg">Паём</label>
                <textarea id="kc-msg" value={form.message} onChange={(e) => setForm((p) => ({ ...p, message: e.target.value.slice(0, MAX) }))} onBlur={blur('message')} placeholder="Паёми худро нависед…" />
                <div className="kdt-row">{err('message') ? <small className="kdt-err">{errors.message}</small> : <span />}<small>{form.message.length}/{MAX}</small></div>
              </div>
              {status === 'error' && <p className="kd-note err">Паём фиристода нашуд. Пайвасти интернетро санҷед ва аз нав кӯшиш кунед.</p>}
              <button type="submit" className="kd-btn" disabled={sending}><Ico n="send" />{sending ? 'Фиристода мешавад…' : 'Фиристодан'}</button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}

export default DesktopContact
