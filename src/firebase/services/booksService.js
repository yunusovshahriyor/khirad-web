// Сервиси китобҳо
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
  orderBy,
  limit,
  startAfter,
  increment,
  getDocFromCache,
  getDocsFromCache
} from 'firebase/firestore'
import { db } from '../config'

const BOOKS_COLLECTION = 'books'

// Бе интернет фавран аз нусхаи нигоҳдошта мехонем (Firestore худаш чанд сония интизор мешавад)
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false
const readDocs = async (q) => {
  if (isOffline()) { try { return await getDocsFromCache(q) } catch { /* нусха нест */ } }
  return getDocs(q)
}
const readDoc = async (ref) => {
  if (isOffline()) { try { return await getDocFromCache(ref) } catch { /* нусха нест */ } }
  return getDoc(ref)
}

// Гирифтани ҳамаи китобҳо
export const getAllBooks = async () => {
  try {
    const booksRef = collection(db, BOOKS_COLLECTION)
    const q = query(booksRef, orderBy('title', 'asc'))
    const querySnapshot = await readDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани китобҳо:', error)
    throw error
  }
}

// Гирифтани китоб бо ID
export const getBookById = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    const bookSnap = await readDoc(bookRef)
    
    if (bookSnap.exists()) {
      return {
        id: bookSnap.id,
        ...bookSnap.data()
      }
    } else {
      throw new Error('Китоб ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани китоб:', error)
    throw error
  }
}

// Ҷустуҷӯи китобҳо
export const searchBooks = async (searchTerm) => {
  try {
    const booksRef = collection(db, BOOKS_COLLECTION)
    const q = query(
      booksRef,
      where('title', '>=', searchTerm),
      where('title', '<=', searchTerm + '\uf8ff'),
      orderBy('title')
    )
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии ҷустуҷӯ:', error)
    throw error
  }
}

// Гирифтани китобҳо бо категория
export const getBooksByCategory = async (categoryName) => {
  try {
    const booksRef = collection(db, BOOKS_COLLECTION)
    const q = query(
      booksRef,
      where('category', '==', categoryName),
      orderBy('title')
    )
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани китобҳо бо категория:', error)
    throw error
  }
}

// Илова кардани китоби нав
export const addBook = async (bookData) => {
  try {
    const booksRef = collection(db, BOOKS_COLLECTION)
    const docRef = await addDoc(booksRef, {
      ...bookData,
      createdAt: new Date(),
      updatedAt: new Date()
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани китоб:', error)
    throw error
  }
}

// Навсозии китоб
export const updateBook = async (bookId, bookData) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await updateDoc(bookRef, {
      ...bookData,
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии навсозии китоб:', error)
    throw error
  }
}

// Нест кардани китоб
export const deleteBook = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await deleteDoc(bookRef)
  } catch (error) {
    console.error('Хатогии нест кардани китоб:', error)
    throw error
  }
}

// Гирифтани китобҳои маъмул
export const getPopularBooks = async (limitCount = 10) => {
  try {
    const booksRef = collection(db, BOOKS_COLLECTION)
    const q = query(
      booksRef,
      orderBy('reads', 'desc'),
      limit(limitCount)
    )
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани китобҳои маъмул:', error)
    throw error
  }
}

// Зиёд кардани favorite дар китоб
export const incrementBookFavorite = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await updateDoc(bookRef, {
      favorite: increment(1),
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии зиёд кардани favorite:', error)
    throw error
  }
}

// Кам кардани favorite дар китоб
export const decrementBookFavorite = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await updateDoc(bookRef, {
      favorite: increment(-1),
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии кам кардани favorite:', error)
    throw error
  }
}

// Зиёд кардани bookmark дар китоб
export const incrementBookBookmark = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await updateDoc(bookRef, {
      bookmark: increment(1),
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии зиёд кардани bookmark:', error)
    throw error
  }
}

// Кам кардани bookmark дар китоб
export const decrementBookBookmark = async (bookId) => {
  try {
    const bookRef = doc(db, BOOKS_COLLECTION, bookId)
    await updateDoc(bookRef, {
      bookmark: increment(-1),
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии кам кардани bookmark:', error)
    throw error
  }
}

