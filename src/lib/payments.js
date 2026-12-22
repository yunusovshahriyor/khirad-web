// Пардохт бо корт тавассути ЮKassa (функсияи yandex/yookassa дар Yandex Cloud).
// То суроғаи функсия гузошта нашавад, тугмаи «Пардохт бо корт» пинҳон аст.
import { auth } from '../firebase/config'

export const PAY_API = (import.meta.env.VITE_PAYMENT_API_URL || '').trim()
export const cardPaymentEnabled = () => Boolean(PAY_API)

const call = async (action, { method = 'GET', body, query = {} } = {}) => {
  const user = auth.currentUser
  if (!user) throw Object.assign(new Error('Аввал ворид шавед'), { code: 'auth' })
  const token = await user.getIdToken()
  const qs = new URLSearchParams({ action, ...query })
  let res
  try {
    res = await fetch(`${PAY_API}?${qs}`, {
      method,
      // Authorization-ро Yandex Cloud барои худ мегирад (403) — токени Firebase дар сарлавҳаи алоҳида
      headers: { 'X-Firebase-Token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new Error('Пайваст нашуд. Интернетро санҷед ва боз кӯшиш кунед.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || `Хатогӣ (${res.status}). Каме баъд боз кӯшиш кунед.`), { status: res.status, data })
  return data
}

const LAST_KEY = 'khirad-last-payment'

// Корбарро ба саҳифаи пардохти ЮKassa мебарад
export const startCardPayment = async (order) => {
  const { orderId, confirmationUrl } = await call('create', { method: 'POST', body: order })
  try { sessionStorage.setItem(LAST_KEY, JSON.stringify({ orderId, ...order, at: Date.now() })) } catch { /* ignore */ }
  window.location.assign(confirmationUrl)
}

export const getPaymentStatus = (orderId) => call('status', { query: { order: orderId } })

export const lastPayment = () => {
  try { return JSON.parse(sessionStorage.getItem(LAST_KEY) || 'null') } catch { return null }
}

// Воридшавӣ аз барнома: рамзи якдафъаинаро ба Firebase custom token иваз мекунад (бе токен)
export const redeemAppLogin = async (code) => {
  let res
  try {
    res = await fetch(`${PAY_API}?action=redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code })
    })
  } catch {
    throw new Error('Пайваст нашуд. Интернетро санҷед ва боз кӯшиш кунед.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.token) throw new Error(data.error || `Хатогӣ (${res.status}). Каме баъд боз кӯшиш кунед.`)
  return data.token
}
