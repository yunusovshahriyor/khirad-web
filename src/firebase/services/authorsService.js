// Сервиси муаллифон
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc
} from 'firebase/firestore'
import { db } from '../config'

const AUTHORS_COLLECTION = 'authors'

const normalizeAuthor = (id, data) => ({
  id,
  ...data,
  name: String(data.name || data.authorName || '').trim(),
  image: data.image || data.authorImage || '',
  info: data.info || data.authorInfo || ''
})

// Гирифтани ҳамаи муаллифон
export const getAllAuthors = async () => {
  try {
    // Дар база майдонҳо authorName / authorImage / authorInfo ном доранд, бинобар ин
    // orderBy('name') ҳамаро хориҷ мекард — ҳамаро гирифта, дар браузер тартиб медиҳем
    const querySnapshot = await getDocs(collection(db, AUTHORS_COLLECTION))
    const collator = new Intl.Collator('ru', { sensitivity: 'base' })
    return querySnapshot.docs
      .map(doc => normalizeAuthor(doc.id, doc.data()))
      .filter(author => author.name)
      .sort((a, b) => collator.compare(a.name, b.name))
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
        return normalizeAuthor(doc.id, doc.data())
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

