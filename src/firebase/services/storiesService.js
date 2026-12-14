// Сервиси сторисҳо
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

const STORIES_COLLECTION = 'stories'

// Гирифтани ҳамаи сторисҳо
export const getAllStories = async () => {
  try {
    const storiesRef = collection(db, STORIES_COLLECTION)
    const q = query(storiesRef, orderBy('order', 'asc'))
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани сторисҳо:', error)
    throw error
  }
}

// Гирифтани сторис бо ID
export const getStoryById = async (storyId) => {
  try {
    const storyRef = doc(db, STORIES_COLLECTION, storyId)
    const storySnap = await getDoc(storyRef)
    
    if (storySnap.exists()) {
      return {
        id: storySnap.id,
        ...storySnap.data()
      }
    } else {
      throw new Error('Сторис ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани сторис:', error)
    throw error
  }
}

// Илова кардани сториси нав
export const addStory = async (storyData) => {
  try {
    const storiesRef = collection(db, STORIES_COLLECTION)
    const docRef = await addDoc(storiesRef, {
      ...storyData,
      createdAt: new Date(),
      updatedAt: new Date()
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани сторис:', error)
    throw error
  }
}

// Навсозии сторис
export const updateStory = async (storyId, storyData) => {
  try {
    const storyRef = doc(db, STORIES_COLLECTION, storyId)
    await updateDoc(storyRef, {
      ...storyData,
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии навсозии сторис:', error)
    throw error
  }
}

// Нест кардани сторис
export const deleteStory = async (storyId) => {
  try {
    const storyRef = doc(db, STORIES_COLLECTION, storyId)
    await deleteDoc(storyRef)
  } catch (error) {
    console.error('Хатогии нест кардани сторис:', error)
    throw error
  }
}


