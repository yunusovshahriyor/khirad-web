// Сервиси баннерҳо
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

const BANNERS_COLLECTION = 'banners'

// Гирифтани ҳамаи баннерҳо
export const getAllBanners = async () => {
  try {
    // Гирифтани document-и "banners" дар collection-и "banners"
    const bannersDocRef = doc(db, BANNERS_COLLECTION, 'banners')
    const bannersDocSnap = await getDoc(bannersDocRef)
    
    if (!bannersDocSnap.exists()) {
      return []
    }
    
    const bannersData = bannersDocSnap.data()
    
    // Табдил додани майдони banner_1, banner_2, ... ба массив
    const banners = []
    Object.keys(bannersData).forEach(key => {
      if (key.startsWith('banner_')) {
        const bookId = bannersData[key]
        if (bookId) {
          banners.push({
            id: key,
            bookId: bookId,
            order: parseInt(key.split('_')[1]) || 0
          })
        }
      }
    })
    
    // Сартирот кардани баннерҳо бо тартиб
    banners.sort((a, b) => a.order - b.order)
    
    return banners
  } catch (error) {
    console.error('Хатогии гирифтани баннерҳо:', error)
    throw error
  }
}

// Гирифтани баннери ягона
export const getBannerById = async (bannerId) => {
  try {
    const bannerRef = doc(db, BANNERS_COLLECTION, bannerId)
    const bannerSnap = await getDoc(bannerRef)
    
    if (bannerSnap.exists()) {
      return {
        id: bannerSnap.id,
        ...bannerSnap.data()
      }
    } else {
      return null
    }
  } catch (error) {
    console.error('Хатогии гирифтани баннер:', error)
    throw error
  }
}

// Илова кардани баннери нав
export const addBanner = async (bannerData) => {
  try {
    const bannersRef = collection(db, BANNERS_COLLECTION)
    const docRef = await addDoc(bannersRef, bannerData)
    return docRef.id
  } catch (error) {
    console.error('Хатогии илова кардани баннер:', error)
    throw error
  }
}

// Навсозии баннер
export const updateBanner = async (bannerId, bannerData) => {
  try {
    const bannerRef = doc(db, BANNERS_COLLECTION, bannerId)
    await updateDoc(bannerRef, bannerData)
  } catch (error) {
    console.error('Хатогии навсозии баннер:', error)
    throw error
  }
}

// Нест кардани баннер
export const deleteBanner = async (bannerId) => {
  try {
    const bannerRef = doc(db, BANNERS_COLLECTION, bannerId)
    await deleteDoc(bannerRef)
  } catch (error) {
    console.error('Хатогии нест кардани баннер:', error)
    throw error
  }
}

