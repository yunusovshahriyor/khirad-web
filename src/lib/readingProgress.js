// Пешрафти хониш ва гӯш кардан: дар браузер (localStorage) ва дар ҳисоби корбар (Firestore)
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { db } from '../firebase/config'

const READ_KEY = 'khirad-reading-progress'
const AUDIO_KEY = 'khirad-audio-positions' // ниг. MobileAudioPlayer
const MAX_ENTRIES = 60

const readJson = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {} } catch { return {} }
}

export const readPdfProgress = (bookId) => readJson(READ_KEY)[bookId] || null

export const savePdfProgress = (bookId, page, total) => {
  if (!bookId || !(page > 0) || !(total > 0)) return
  try {
    const all = readJson(READ_KEY)
    all[bookId] = { page, total, at: Date.now() }
    const trimmed = Object.entries(all)
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, MAX_ENTRIES)
    localStorage.setItem(READ_KEY, JSON.stringify(Object.fromEntries(trimmed)))
  } catch { /* холӣ */ }
}

/**
 * Китобҳое, ки корбар оғоз кардааст (PDF ва аудио), навтарин аввал.
 * @returns {{ bookId: string, kind: 'pdf'|'audio', page?: number, total?: number, trackId?: string, at: number }[]}
 */
export const readingHistory = () => {
  const out = new Map()
  Object.entries(readJson(READ_KEY)).forEach(([bookId, v]) => {
    if (v && v.at) out.set(bookId, { bookId, kind: 'pdf', page: v.page, total: v.total, at: v.at })
  })
  Object.entries(readJson(AUDIO_KEY)).forEach(([bookId, v]) => {
    if (!v || !v.at) return
    const prev = out.get(bookId)
    if (!prev || v.at > prev.at) out.set(bookId, { bookId, kind: 'audio', trackId: v.trackId, time: v.time, at: v.at })
  })
  return [...out.values()].sort((a, b) => b.at - a.at)
}

// ── Ҳамоҳангсозӣ бо ҳисоб (ҳамон формате, ки барномаи Android менависад) ──
// Users/{uid}/readingProgress/{bookId}:
//   { bookId, bookName, currentPage (аз 0), totalPages, isFinished, lastReadTime (ms) }
// Users/{uid}/finishedBooks/{bookId}: { finishedAt }

const progressDoc = (uid, bookId) => doc(db, 'Users', uid, 'readingProgress', bookId)

const fromCloud = (bookId, d) => {
  const total = Number(d?.totalPages) || 0
  const current = Number(d?.currentPage)
  if (!(total > 0) || !Number.isFinite(current)) return null
  return { bookId, page: current + 1, total, at: Number(d.lastReadTime) || 0, finished: d.isFinished === true }
}

/** Пешрафти як китоб аз ҳисоб (ё null) */
export const fetchCloudProgress = async (uid, bookId) => {
  if (!uid || !bookId) return null
  try {
    const snap = await getDoc(progressDoc(uid, bookId))
    return snap.exists() ? fromCloud(bookId, snap.data()) : null
  } catch (e) {
    console.warn('readingProgress хонда нашуд:', e?.code || e)
    return null
  }
}

/** Ҳамаи китобҳои оғозшуда аз ҳисоб (барои «Давоми хониш») */
export const fetchAllCloudProgress = async (uid) => {
  if (!uid) return []
  try {
    const snap = await getDocs(collection(db, 'Users', uid, 'readingProgress'))
    return snap.docs.map((d) => fromCloud(d.id, d.data())).filter(Boolean)
  } catch (e) {
    console.warn('readingProgress хонда нашуд:', e?.code || e)
    return []
  }
}

/** Навтаринро аз байни маҳаллӣ ва ҳисоб интихоб мекунад */
export const newestProgress = (local, cloud) => {
  if (!local) return cloud || null
  if (!cloud) return local
  return (cloud.at || 0) > (local.at || 0) ? cloud : local
}

/** Нигоҳ доштан дар ҳисоб; page — аз 1 */
export const saveCloudProgress = async (uid, { bookId, bookName, page, total }) => {
  if (!uid || !bookId || !(page > 0) || !(total > 0)) return
  const currentPage = page - 1
  const isFinished = currentPage >= total - 1
  try {
    await setDoc(progressDoc(uid, bookId), {
      bookId,
      bookName: bookName || '',
      currentPage,
      totalPages: total,
      isFinished,
      lastReadTime: Date.now()
    })
    if (isFinished) {
      await setDoc(doc(db, 'Users', uid, 'finishedBooks', bookId), { finishedAt: Date.now() })
    }
  } catch (e) {
    console.warn('readingProgress сабт нашуд:', e?.code || e)
  }
}

// ── Мавқеи аудио (ҳамон формат дар барномаи Android) ──
// Users/{uid}/audioProgress/{bookId}:
//   { bookId, chapterId, positionMs, durationMs, bookTitle, bookImage, updatedAt (ms), source }
// chapterId — ҳамон books/{id}.audioTracks[].id

const AUDIO_PUSH_INTERVAL = 20000
const lastAudioPush = new Map()
const audioDoc = (uid, bookId) => doc(db, 'Users', uid, 'audioProgress', bookId)

/** Мавқеи гӯш карданро ба ҳисоб мефиристад (ҳар 20 сония як бор, force — фавран) */
export const saveCloudAudio = (uid, { bookId, trackId, time, duration, bookTitle, bookImage }, force = false) => {
  if (!uid || !bookId || trackId == null || !(time >= 0)) return
  const now = Date.now()
  if (!force && now - (lastAudioPush.get(bookId) || 0) < AUDIO_PUSH_INTERVAL) return
  lastAudioPush.set(bookId, now)
  const data = {
    bookId,
    chapterId: String(trackId),
    positionMs: Math.floor(time * 1000),
    durationMs: Number.isFinite(duration) && duration > 0 ? Math.floor(duration * 1000) : 0,
    updatedAt: now,
    source: 'web'
  }
  if (bookTitle) data.bookTitle = String(bookTitle)
  if (bookImage && /^https?:/.test(bookImage)) data.bookImage = String(bookImage)
  setDoc(audioDoc(uid, bookId), data, { merge: true })
    .catch((e) => console.warn('audioProgress сабт нашуд:', e?.code || e))
}

const rememberAudio = (bookId, d) => {
  const chapterId = d?.chapterId
  const at = Number(d?.updatedAt) || 0
  if (!bookId || chapterId == null || chapterId === '' || !at) return false
  try {
    const all = readJson(AUDIO_KEY)
    if ((all[bookId]?.at || 0) >= at) return false
    all[bookId] = { trackId: String(chapterId), time: Math.floor((Number(d.positionMs) || 0) / 1000), at }
    localStorage.setItem(AUDIO_KEY, JSON.stringify(all))
    return true
  } catch { return false }
}

/** Мавқеи як китоб аз ҳисоб; агар навтар бошад, нусхаи маҳаллиро нав мекунад. true — нав шуд */
export const pullCloudAudio = async (uid, bookId) => {
  if (!uid || !bookId) return false
  try {
    const snap = await getDoc(audioDoc(uid, bookId))
    return snap.exists() ? rememberAudio(bookId, snap.data()) : false
  } catch (e) {
    console.warn('audioProgress хонда нашуд:', e?.code || e)
    return false
  }
}

/** Ҳамаи мавқеъҳои аудио аз ҳисоб (барои «Давоми гӯш кардан») */
export const pullAllCloudAudio = async (uid) => {
  if (!uid) return false
  try {
    const snap = await getDocs(collection(db, 'Users', uid, 'audioProgress'))
    let changed = false
    snap.docs.forEach((d) => { if (rememberAudio(d.id, d.data())) changed = true })
    return changed
  } catch (e) {
    console.warn('audioProgress хонда нашуд:', e?.code || e)
    return false
  }
}

/** Пас аз хондани ҳисоб нусхаи маҳаллиро низ нав мекунем, то бе интернет ҳам дуруст бошад */
export const rememberLocally = (p) => {
  if (!p?.bookId) return
  try {
    const all = readJson(READ_KEY)
    if ((all[p.bookId]?.at || 0) >= (p.at || 0)) return
    all[p.bookId] = { page: p.page, total: p.total, at: p.at }
    localStorage.setItem(READ_KEY, JSON.stringify(all))
  } catch { /* холӣ */ }
}
