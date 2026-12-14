// Сервиси категорияҳо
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

const CATEGORIES_COLLECTION = 'categories'

// Гирифтани ҳамаи категорияҳо
export const getAllCategories = async () => {
  try {
    const categoriesRef = collection(db, CATEGORIES_COLLECTION)
    const q = query(categoriesRef, orderBy('name', 'asc'))
    const querySnapshot = await getDocs(q)
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }))
  } catch (error) {
    console.error('Хатогии гирифтани категорияҳо:', error)
    throw error
  }
}

// Гирифтани категория бо ID
export const getCategoryById = async (categoryId) => {
  try {
    const categoryRef = doc(db, CATEGORIES_COLLECTION, categoryId)
    const categorySnap = await getDoc(categoryRef)
    
    if (categorySnap.exists()) {
      return {
        id: categorySnap.id,
        ...categorySnap.data()
      }
    } else {
      throw new Error('Категория ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани категория:', error)
    throw error
  }
}

// Илова кардани категорияи нав
export const addCategory = async (categoryData) => {
  try {
    const categoriesRef = collection(db, CATEGORIES_COLLECTION)
    const docRef = await addDoc(categoriesRef, {
      ...categoryData,
      createdAt: new Date(),
      updatedAt: new Date()
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани категория:', error)
    throw error
  }
}

// Навсозии категория
export const updateCategory = async (categoryId, categoryData) => {
  try {
    const categoryRef = doc(db, CATEGORIES_COLLECTION, categoryId)
    await updateDoc(categoryRef, {
      ...categoryData,
      updatedAt: new Date()
    })
  } catch (error) {
    console.error('Хатогии навсозии категория:', error)
    throw error
  }
}

// Нест кардани категория
export const deleteCategory = async (categoryId) => {
  try {
    const categoryRef = doc(db, CATEGORIES_COLLECTION, categoryId)
    await deleteDoc(categoryRef)
  } catch (error) {
    console.error('Хатогии нест кардани категория:', error)
    throw error
  }
}


