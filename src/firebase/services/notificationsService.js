// Сервиси огоҳиномаҳо — ҳамон маълумоте, ки панели админ менависад:
//   notifications/{id}               — огоҳиномаҳои умумӣ барои ҳама
//   Users/{uid}/notifications/{id}   — огоҳиномаҳои шахсӣ (дастрасӣ ба китоб, обуна, китоби нави муаллиф)
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore'
import { db } from '../config'

const GLOBAL_COLLECTION = 'notifications'
const READ_KEY = 'khirad-read-notifications'
const READ_EVENT = 'khirad-notifications-read'

const toMillis = (value) => {
  if (!value) return 0
  if (typeof value === 'number') return value < 1e12 ? value * 1000 : value
  if (typeof value.toMillis === 'function') return value.toMillis()
  if (typeof value.seconds === 'number') return value.seconds * 1000
  const t = new Date(value).getTime()
  return Number.isNaN(t) ? 0 : t
}

// bookId-ро аз майдони bookId ё actionUrl ("bookId=...") мегирем
const resolveBookId = (data) => {
  if (typeof data.bookId === 'string' && data.bookId.trim()) return data.bookId.trim()
  const match = typeof data.actionUrl === 'string' && data.actionUrl.match(/bookId=([^&\s]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

const normalize = (id, data, scope) => ({
  id,
  key: `${scope}:${id}`,
  scope,
  title: typeof data.title === 'string' ? data.title : '',
  message: typeof data.message === 'string' ? data.message : '',
  imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
  actionType: typeof data.actionType === 'string' ? data.actionType : '',
  actionUrl: typeof data.actionUrl === 'string' ? data.actionUrl : '',
  category: typeof data.category === 'string' ? data.category : '',
  bookId: resolveBookId(data),
  timestamp: toMillis(data.timestamp),
  isRead: data.isRead === true
})

export const getNotifications = async (userId) => {
  const tasks = [getDocs(collection(db, GLOBAL_COLLECTION))]
  if (userId) tasks.push(getDocs(collection(db, 'Users', userId, 'notifications')))
  const [globalRes, personalRes] = await Promise.allSettled(tasks)
  if (globalRes.status === 'rejected' && (!personalRes || personalRes.status === 'rejected')) {
    throw globalRes.reason
  }
  const list = []
  if (globalRes.status === 'fulfilled') {
    globalRes.value.docs.forEach((d) => list.push(normalize(d.id, d.data(), 'global')))
  }
  if (personalRes?.status === 'fulfilled') {
    personalRes.value.docs.forEach((d) => list.push(normalize(d.id, d.data(), 'personal')))
  }
  return list.filter((n) => n.title || n.message).sort((a, b) => b.timestamp - a.timestamp)
}

// Огоҳиномаҳои умумӣ барои ҳама якеанд, бинобар ин «хондашуда»-ро дар дастгоҳ нигоҳ медорем
export const getReadKeys = () => {
  try {
    const list = JSON.parse(localStorage.getItem(READ_KEY) || '[]')
    return new Set(Array.isArray(list) ? list : [])
  } catch {
    return new Set()
  }
}

export const isNotificationRead = (n, readKeys = getReadKeys()) =>
  readKeys.has(n.key) || (n.scope === 'personal' && n.isRead)

export const markNotificationsRead = (items, userId) => {
  const keys = getReadKeys()
  items.forEach((n) => keys.add(n.key))
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...keys].slice(-500)))
  } catch { /* ignore */ }
  window.dispatchEvent(new Event(READ_EVENT))
  if (!userId) return
  items
    .filter((n) => n.scope === 'personal' && !n.isRead)
    .forEach((n) => {
      updateDoc(doc(db, 'Users', userId, 'notifications', n.id), { isRead: true }).catch(() => {})
    })
}

export const onNotificationsRead = (fn) => {
  window.addEventListener(READ_EVENT, fn)
  return () => window.removeEventListener(READ_EVENT, fn)
}
