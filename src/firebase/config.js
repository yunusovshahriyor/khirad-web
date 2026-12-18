// Конфигуратсияи Firebase
import { initializeApp } from 'firebase/app'
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

// Маълумоти конфигуратсияи Firebase
// Ин маълумотро аз Firebase Console гиред: Project Settings > Your apps
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

// Инициализатсияи Firebase
const app = initializeApp(firebaseConfig)

// Инициализатсияи Firestore
// Нусхаи маълумот дар IndexedDB нигоҳ дошта мешавад: бе интернет китобҳое,
// ки қаблан дида шуда буданд, боз намоён мешаванд
const createDb = () => {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  } catch (e) {
    console.warn('Нусхаи офлайн фаъол нашуд:', e?.code || e)
    return getFirestore(app)
  }
}
export const db = createDb()

// Инициализатсияи Authentication
export const auth = getAuth(app)

export default app


