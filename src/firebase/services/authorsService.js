// Сервиси муаллифон
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
} from 'firebase/firestore'
import { db } from '../config'

const AUTHORS_COLLECTION = 'authors'

// Гирифтани ҳамаи муаллифон
export const getAllAuthors = async () => {
  try {
    const authorsRef = collection(db, AUTHORS_COLLECTION)
    const q = query(authorsRef, orderBy('name', 'asc'))
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани муаллифон:', error)
    throw error
  }
}

// Гирифтани муаллиф бо ID
export const getAuthorById = async (authorId) => {
  try {
    const authorRef = doc(db, AUTHORS_COLLECTION, authorId)
    const authorSnap = await getDoc(authorRef)
    
    if (authorSnap.exists()) {
      return {
        id: authorSnap.id,
        ...authorSnap.data()
      }
    } else {
      throw new Error('Муаллиф ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани муаллиф:', error)
    throw error
  }
}

// Гирифтани муаллиф бо ном
export const getAuthorByName = async (authorName) => {
  try {
    const authorsRef = collection(db, AUTHORS_COLLECTION)
    const querySnapshot = await getDocs(authorsRef)
    
    const target = String(authorName || '').trim()
    const author = querySnapshot.docs
      .map(doc => {
        const data = doc.data()
        // Дар база майдонҳо authorName / authorImage / authorInfo ном доранд
        return {
          id: doc.id,
          ...data,
          name: data.name || data.authorName || '',
          image: data.image || data.authorImage || '',
          info: data.info || data.authorInfo || ''
        }
      })
      .find(author => author.name.trim() === target)
    
    return author || null
  } catch (error) {
    console.error('Хатогии ёфтани муаллиф бо ном:', error)
    throw error
  }
}

// Илова кардани муаллифи нав
export const addAuthor = async (authorData) => {
  try {
    const authorsRef = collection(db, AUTHORS_COLLECTION)
    const docRef = await addDoc(authorsRef, {
      ...authorData,
      createdAt: new Date(),
      updatedAt: new Date()
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани муаллиф:', error)
    throw error
  }
}

// Навсозии муаллиф
export const updateAuthor = async (authorId, authorData) => {
  try {
    const authorRef = doc(db, AUTHORS_COLLECTION, authorId)
    await updateDoc(authorRef, {
      ...authorData,
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии навсозии муаллиф:', error)
    throw error
  }
}

// Нест кардани муаллиф
export const deleteAuthor = async (authorId) => {
  try {
    const authorRef = doc(db, AUTHORS_COLLECTION, authorId)
    await deleteDoc(authorRef)
  } catch (error) {
    console.error('Хатогии нест кардани муаллиф:', error)
    throw error
  }
}

