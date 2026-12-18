// Сервиси корбарон
import { syncPublicProfile } from '../../lib/publicProfile'
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  setDoc,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore'
import { db } from '../config'

// Профилҳои корбарон дар Firestore дар коллексияи `Users/{uid}` ҷойгиранд
// (ҳамон ҷое ки барномаи мобилӣ ва панели админ истифода мебаранд).
const USERS_COLLECTION = 'Users'

// Дастрасӣ ба китоб — ҳамон манбае, ки барномаи Android ва панели админ истифода мебаранд:
//   Users/{uid}/purchasedBooks/{bookId}  бо  purchased: true  (танҳо админ/сервер медиҳад)
//   Users/{uid}/subscription/current     бо status: "active" ва endDate дар оянда (обуна)
// Майдони кӯҳнаи `purchasedBooks` дар худи профил ба ҳисоб гирифта намешавад:
// онро корбар худаш тағйир дода метавонад, бинобар ин дастрасӣ намедиҳад.
const getPurchasedBookIds = async (userId) => {
  try {
    const snap = await getDocs(collection(db, USERS_COLLECTION, userId, 'purchasedBooks'))
    return snap.docs
      .filter(d => d.data()?.purchased === true)
      .map(d => d.id)
  } catch (error) {
    console.warn('purchasedBooks хонда нашуд:', error?.code || error)
    return []
  }
}

export const isSubscriptionActive = (sub) => {
  if (!sub || sub.status !== 'active') return false
  const end = sub.endDate?.toDate ? sub.endDate.toDate() : (sub.endDate ? new Date(sub.endDate) : null)
  return Boolean(end && !Number.isNaN(end.getTime()) && end.getTime() > Date.now())
}

export const getSubscription = async (userId) => {
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, userId, 'subscription', 'current'))
    const data = snap.exists() ? snap.data() : null
    return { active: isSubscriptionActive(data), plan: data?.plan || null, endDate: data?.endDate?.toDate?.() || null }
  } catch (error) {
    console.warn('subscription хонда нашуд:', error?.code || error)
    return { active: false, plan: null, endDate: null }
  }
}

// Дархости хариди китоб, ки бот пас аз «✅ Ман пардохт кардам» месозад ва админ ҳанӯз тасдиқ накардааст
export const getPendingBookRequest = async (userId, bookId) => {
  if (!userId || !bookId) return null
  try {
    const snap = await getDocs(query(
      collection(db, 'bookPurchaseRequests'),
      where('userId', '==', userId),
      where('bookId', '==', bookId),
      where('status', '==', 'pending')
    ))
    if (snap.empty) return null
    const d = snap.docs[0].data()
    return { id: snap.docs[0].id, requestedAt: d.requestedAt?.toDate?.() || null, priceSmn: d.priceSmn || null }
  } catch (error) {
    console.warn('bookPurchaseRequests хонда нашуд:', error?.code || error)
    return null
  }
}

// Оё корбар китобро кушода метавонад (харида ё обуна дорад)
export const userHasBookAccess = (userData, bookId) =>
  Boolean(userData && (userData.hasActiveSubscription || (userData.purchasedBooks || []).includes(bookId)))

// Илова/нест кардани ID ба массиви профил (ҳуҷҷат набошад — сохта мешавад)
const updateIdList = async (userId, field, bookId, add) => {
  const userRef = doc(db, USERS_COLLECTION, userId)
  await setDoc(userRef, {
    [field]: add ? arrayUnion(bookId) : arrayRemove(bookId),
    updatedAt: new Date()
  }, { merge: true })
}

// Гирифтани корбар бо ID
export const getUserById = async (userId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const data = userSnap.data()
      const [purchasedBooks, subscription] = await Promise.all([getPurchasedBookIds(userId), getSubscription(userId)])
      return {
        id: userSnap.id,
        ...data,
        purchasedBooks,
        subscription,
        hasActiveSubscription: subscription.active
      }
    } else {
      throw new Error('Корбар ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани корбар:', error)
    throw error
  }
}

// Илова кардани корбари нав
export const addUser = async (userData) => {
  try {
    const usersRef = collection(db, USERS_COLLECTION)
    const docRef = await addDoc(usersRef, {
      ...userData,
      createdAt: new Date(),
      updatedAt: new Date()
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани корбар:', error)
    throw error
  }
}

// Навсозии корбар
export const updateUser = async (userId, userData) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    await updateDoc(userRef, {
      ...userData,
      updatedAt: new Date()
    })
    if ('nameUser' in userData || 'imageUser' in userData) syncPublicProfile(userId)
  } catch (error) {
    console.error('Хатогии навсозии корбар:', error)
    throw error
  }
}

// Илова кардани китоб ба favoriteBooks
export const addToFavorites = async (userId, bookId) => {
  try {
    await updateIdList(userId, 'favoriteBooks', bookId, true)
  } catch (error) {
    console.error('Хатогии илова кардани ба favoriteBooks:', error)
    throw error
  }
}

// Нест кардани китоб аз favoriteBooks
export const removeFromFavorites = async (userId, bookId) => {
  try {
    await updateIdList(userId, 'favoriteBooks', bookId, false)
  } catch (error) {
    console.error('Хатогии нест кардани аз favoriteBooks:', error)
    throw error
  }
}

// Илова кардани китоб ба bookmarks
export const addToBookmarks = async (userId, bookId) => {
  try {
    await updateIdList(userId, 'bookmarks', bookId, true)
  } catch (error) {
    console.error('Хатогии илова кардани ба bookmarks:', error)
    throw error
  }
}

// Нест кардани китоб аз bookmarks
export const removeFromBookmarks = async (userId, bookId) => {
  try {
    await updateIdList(userId, 'bookmarks', bookId, false)
  } catch (error) {
    console.error('Хатогии нест кардани аз bookmarks:', error)
    throw error
  }
}

// Илова кардани ба таърихчаи хондан
export const addToReadingHistory = async (userId, bookId, progress = 0) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const readingHistory = userData.readingHistory || []
      
      const existingIndex = readingHistory.findIndex(item => item.bookId === bookId)
      const historyItem = {
        bookId,
        progress,
        lastReadAt: new Date()
      }
      
      if (existingIndex >= 0) {
        readingHistory[existingIndex] = historyItem
      } else {
        readingHistory.push(historyItem)
      }
      
      await updateDoc(userRef, {
        readingHistory,
        updatedAt: new Date()
      })
    }
  } catch (error) {
    console.error('Хатогии илова кардани ба таърихча:', error)
    throw error
  }
}

// Илова кардани китоб ба viewedBooks (ҳангоми дидани саҳифаи китоб)
export const addToViewedBooks = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const viewedBooks = userData.viewedBooks || []
      
      // Агар китоб аллакай дар рӯйхат набошад, онро илова мекунем
      if (!viewedBooks.includes(bookId)) {
        viewedBooks.push(bookId)
        await updateDoc(userRef, {
          viewedBooks,
          updatedAt: new Date()
        })
      }
    }
  } catch (error) {
    console.error('Хатогии илова кардани ба viewedBooks:', error)
    throw error
  }
}

// Илова кардани китоб ба books_waiting_purchase (ҳангоми талаб кардани харид)
export const addToWaitingPurchase = async (userId, bookId, paymentMethod) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const booksWaitingPurchase = userData.books_waiting_purchase || []
      
      // Тафтиш кардани оё китоб аллакай дар рӯйхати интизорӣ мавҷуд аст
      const existingIndex = booksWaitingPurchase.findIndex(
        item => (typeof item === 'string' ? item === bookId : item.bookId === bookId)
      )
      
      const purchaseItem = {
        bookId: bookId,
        paymentMethod: paymentMethod || 'card',
        createdAt: new Date(),
        status: 'waiting'
      }
      
      if (existingIndex >= 0) {
        // Агар мавҷуд бошад, навсозӣ мекунем
        booksWaitingPurchase[existingIndex] = purchaseItem
      } else {
        // Агар мавҷуд набошад, илова мекунем
        booksWaitingPurchase.push(purchaseItem)
      }
      
      await updateDoc(userRef, {
        books_waiting_purchase: booksWaitingPurchase,
        updatedAt: new Date()
      })
    }
  } catch (error) {
    console.error('Хатогии илова кардани ба books_waiting_purchase:', error)
    throw error
  }
}

// Нест кардани китоб аз books_waiting_purchase
export const removeFromWaitingPurchase = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const booksWaitingPurchase = userData.books_waiting_purchase || []
      
      // Нест кардани китоб аз рӯйхат
      const filteredBooks = booksWaitingPurchase.filter(
        item => (typeof item === 'string' ? item !== bookId : item.bookId !== bookId)
      )
      
      await updateDoc(userRef, {
        books_waiting_purchase: filteredBooks,
        updatedAt: new Date()
      })
    }
  } catch (error) {
    console.error('Хатогии нест кардани аз books_waiting_purchase:', error)
    throw error
  }
}
