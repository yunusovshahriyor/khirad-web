// Шарҳҳои китоб — ҳамон сохтор ва мантиқе, ки барномаи Android истифода мебарад:
//   Comments/{bookId}/items/{commentId}
//   { comment, currentTime: "yyyy-MM-dd HH:mm", publisher: uid, parentId?, rating? (1..5),
//     likeCount, dislikeCount, votes: { uid: "like" | "dislike" } }
import {
  collection, doc, onSnapshot, addDoc, updateDoc, getDocs, getDoc, writeBatch,
  runTransaction, setDoc
} from 'firebase/firestore'
import { db } from '../config'

export const LIKE = 'like'
export const DISLIKE = 'dislike'

const itemsRef = (bookId) => collection(db, 'Comments', bookId, 'items')

const pad = (n) => String(n).padStart(2, '0')
export const formatCurrentTime = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`

export const isRootComment = (c) => !c?.parentId || !String(c.parentId).trim()

// Шарҳҳои асосӣ (навтарин аввал) ва ҷавобҳои ҳар яке (кӯҳнатарин аввал — мисли сӯҳбат)
export const buildThreads = (all) => {
  const roots = []
  const replies = new Map()
  for (const c of all) {
    if (!c.id) continue
    if (isRootComment(c)) roots.push(c)
    else {
      if (!replies.has(c.parentId)) replies.set(c.parentId, [])
      replies.get(c.parentId).push(c)
    }
  }
  const byTimeDesc = (a, b) => String(b.currentTime || '').localeCompare(String(a.currentTime || ''))
  roots.sort(byTimeDesc)
  return roots.map((root) => ({
    ...root,
    replies: (replies.get(root.id) || []).sort((a, b) => -byTimeDesc(a, b))
  }))
}

export const subscribeComments = (bookId, onChange, onError) =>
  onSnapshot(
    itemsRef(bookId),
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => { console.error('Хатогии хондани шарҳҳо:', err); onError?.(err) }
  )

export const addComment = async (bookId, { uid, text, parentId = null, rating = 0 }) => {
  const data = {
    comment: text,
    currentTime: formatCurrentTime(),
    publisher: uid,
    likeCount: 0,
    dislikeCount: 0
  }
  if (parentId) data.parentId = parentId
  if (rating > 0) data.rating = rating
  await addDoc(itemsRef(bookId), data)
  if (!parentId && rating > 0) await recalculateBookRating(bookId).catch(() => undefined)
}

export const updateComment = async (bookId, commentId, { text, rating = 0, includeRating = false }) => {
  const updates = { comment: text, currentTime: formatCurrentTime() }
  if (includeRating && rating >= 1) updates.rating = rating
  await updateDoc(doc(db, 'Comments', bookId, 'items', commentId), updates)
  if (includeRating) await recalculateBookRating(bookId).catch(() => undefined)
}

// Шарҳ бо ҳамаи ҷавобҳояш нест карда мешавад
export const deleteCommentWithReplies = async (bookId, commentId) => {
  const snap = await getDocs(itemsRef(bookId))
  const batch = writeBatch(db)
  let matched = false
  snap.docs.forEach((d) => {
    if (d.id === commentId || d.data().parentId === commentId) {
      batch.delete(d.ref)
      matched = true
    }
  })
  if (!matched) throw new Error('not-found')
  await batch.commit()
  await recalculateBookRating(bookId).catch(() => undefined)
}

// Лайк / дизлайк: такрори ҳамон реаксия онро бекор мекунад
export const toggleReaction = (bookId, commentId, uid, target) =>
  runTransaction(db, async (tx) => {
    const ref = doc(db, 'Comments', bookId, 'items', commentId)
    const snap = await tx.get(ref)
    if (!snap.exists()) return
    const data = snap.data()
    let likeCount = Number(data.likeCount) || 0
    let dislikeCount = Number(data.dislikeCount) || 0
    const votes = { ...(data.votes || {}) }
    const previous = votes[uid]
    if (previous === target) {
      delete votes[uid]
      if (target === LIKE) likeCount = Math.max(0, likeCount - 1)
      else dislikeCount = Math.max(0, dislikeCount - 1)
    } else {
      votes[uid] = target
      if (previous === LIKE) likeCount = Math.max(0, likeCount - 1)
      if (previous === DISLIKE) dislikeCount = Math.max(0, dislikeCount - 1)
      if (target === LIKE) likeCount += 1
      else dislikeCount += 1
    }
    tx.update(ref, { likeCount, dislikeCount, votes })
  })

// Баҳои китоб — миёнаи вазндор (Bayesian), айнан мисли BookRatingHelper дар Android:
// score = (C·5 + Σ) / (C + n), C = 40; барои ҳар корбар танҳо охирин баҳо ҳисоб мешавад.
const PRIOR_WEIGHT = 40
const DEFAULT_RATING = 5

export const smoothedAverage = (sum, count) =>
  count <= 0 ? DEFAULT_RATING : Math.min(5, Math.max(0, (PRIOR_WEIGHT * DEFAULT_RATING + sum) / (PRIOR_WEIGHT + count)))

export const recalculateBookRating = async (bookId) => {
  const snap = await getDocs(itemsRef(bookId))
  const latest = new Map()
  snap.docs.forEach((d) => {
    const c = d.data()
    if (!isRootComment(c)) return
    const rating = Number(c.rating)
    if (!(rating >= 1 && rating <= 5) || !c.publisher) return
    const time = String(c.currentTime || '')
    const prev = latest.get(c.publisher)
    if (!prev || time >= prev.time) latest.set(c.publisher, { time, rating })
  })
  let sum = 0
  latest.forEach((v) => { sum += v.rating })
  const count = latest.size
  const rating = smoothedAverage(sum, count)
  await setDoc(doc(db, 'books', bookId), { rating, ratingCount: count, ratingSum: sum }, { merge: true })
  return { rating, count }
}

// Ному акси нависандагон — ҳар корбар як бор хонда мешавад
const profileCache = new Map()
export const getCommentAuthor = (uid) => {
  if (!uid) return Promise.resolve(null)
  if (!profileCache.has(uid)) {
    // Аввал профили кушода (publicProfiles); Users-и корбарони дигар барои ҳама пӯшида аст
    const toAuthor = (u) => {
      const image = u.imageUser || u.image || ''
      // Firebase Storage баста аст — ин суроғаҳо кушода намешаванд
      return { name: u.nameUser || u.name || '', image: image.includes('firebasestorage.googleapis.com') ? '' : image }
    }
    profileCache.set(uid, getDoc(doc(db, 'publicProfiles', uid))
      .then((snap) => (snap.exists() ? toAuthor(snap.data()) : Promise.reject(new Error('no public profile'))))
      .catch(() => getDoc(doc(db, 'Users', uid)).then((snap) => (snap.exists() ? toAuthor(snap.data()) : null)))
      .catch(() => null))
  }
  return profileCache.get(uid)
}
