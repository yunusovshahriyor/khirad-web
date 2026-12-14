// Сервиси корбарон
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where
} from 'firebase/firestore'
import { db } from '../config'

const USERS_COLLECTION = 'users'

// Гирифтани корбар бо ID
export const getUserById = async (userId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      return {
        id: userSnap.id,
        ...userSnap.data()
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
  } catch (error) {
    console.error('Хатогии навсозии корбар:', error)
    throw error
  }
}

// Илова кардани китоб ба рӯйхати китобҳои харидашуда
export const addPurchasedBook = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const purchasedBooks = userData.purchasedBooks || []
      
      if (!purchasedBooks.includes(bookId)) {
        purchasedBooks.push(bookId)
        await updateDoc(userRef, {
          purchasedBooks,
          updatedAt: new Date()
        })
      }
    }
  } catch (error) {
    console.error('Хатогии илова кардани китоб:', error)
    throw error
  }
}

// Илова кардани китоб ба favoriteBooks
export const addToFavorites = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const favoriteBooks = userData.favoriteBooks || []
      
      if (!favoriteBooks.includes(bookId)) {
        favoriteBooks.push(bookId)
        await updateDoc(userRef, {
          favoriteBooks,
          updatedAt: new Date()
        })
      }
    }
  } catch (error) {
    console.error('Хатогии илова кардани ба favoriteBooks:', error)
    throw error
  }
}

// Нест кардани китоб аз favoriteBooks
export const removeFromFavorites = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const favoriteBooks = (userData.favoriteBooks || []).filter(id => id !== bookId)
      
      await updateDoc(userRef, {
        favoriteBooks,
        updatedAt: new Date()
      })
    }
  } catch (error) {
    console.error('Хатогии нест кардани аз favoriteBooks:', error)
    throw error
  }
}

// Илова кардани китоб ба bookmarks
export const addToBookmarks = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const bookmarks = userData.bookmarks || []
      
      if (!bookmarks.includes(bookId)) {
        bookmarks.push(bookId)
        await updateDoc(userRef, {
          bookmarks,
          updatedAt: new Date()
        })
      }
    }
  } catch (error) {
    console.error('Хатогии илова кардани ба bookmarks:', error)
    throw error
  }
}

// Нест кардани китоб аз bookmarks
export const removeFromBookmarks = async (userId, bookId) => {
  try {
    const userRef = doc(db, USERS_COLLECTION, userId)
    const userSnap = await getDoc(userRef)
    
    if (userSnap.exists()) {
      const userData = userSnap.data()
      const bookmarks = (userData.bookmarks || []).filter(id => id !== bookId)
      
      await updateDoc(userRef, {
        bookmarks,
        updatedAt: new Date()
      })
    }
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
