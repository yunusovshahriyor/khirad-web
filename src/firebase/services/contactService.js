// Сервиси паёмҳои тамос
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  query,
  where,
  orderBy
} from 'firebase/firestore'
import { db } from '../config'

const CONTACT_MESSAGES_COLLECTION = 'contactMessages'

// Илова кардани паёми тамос
export const addContactMessage = async (messageData) => {
  try {
    const messagesRef = collection(db, CONTACT_MESSAGES_COLLECTION)
    const docRef = await addDoc(messagesRef, {
      ...messageData,
      createdAt: new Date(),
      updatedAt: new Date(),
      read: false // Паём барои аввал хонда нашуд
    })
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани паёми тамос:', error)
    throw error
  }
}

// Гирифтани паёми тамос бо ID
export const getContactMessageById = async (messageId) => {
  try {
    const messageRef = doc(db, CONTACT_MESSAGES_COLLECTION, messageId)
    const messageSnap = await getDoc(messageRef)
    
    if (messageSnap.exists()) {
      return {
        id: messageSnap.id,
        ...messageSnap.data()
      }
    } else {
      throw new Error('Паём ёфт нашуд')
    }
  } catch (error) {
    console.error('Хатогии гирифтани паёми тамос:', error)
    throw error
  }
}

// Гирифтани ҳамаи паёмҳои тамос
export const getAllContactMessages = async () => {
  try {
    const messagesRef = collection(db, CONTACT_MESSAGES_COLLECTION)
    const q = query(messagesRef, orderBy('createdAt', 'desc'))
    const querySnapshot = await getDocs(q)
    
    const messages = []
    querySnapshot.forEach((doc) => {
      messages.push({
        id: doc.id,
        ...doc.data()
      })
    })
    
    return messages
  } catch (error) {
    console.error('Хатогии гирифтани паёмҳои тамос:', error)
    throw error
  }
}

// Гирифтани паёмҳои хонданашуда
export const getUnreadContactMessages = async () => {
  try {
    const messagesRef = collection(db, CONTACT_MESSAGES_COLLECTION)
    const q = query(messagesRef, where('read', '==', false))
    const querySnapshot = await getDocs(q)
    
    const messages = []
    querySnapshot.forEach((doc) => {
      messages.push({
        id: doc.id,
        ...doc.data()
      })
    })
    
    // Дар client-side ба тартиби createdAt ҷудо карда мешавад
    messages.sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0
      const bTime = b.createdAt?.toMillis?.() || 0
      return bTime - aTime
    })
    
    return messages
  } catch (error) {
    console.error('Хатогии гирифтани паёмҳои хонданашуда:', error)
    throw error
  }
}

