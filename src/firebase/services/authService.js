// Сервиси Authentication бо Firebase
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { doc, setDoc, getDoc, collection, query, where, getDocs } from 'firebase/firestore'
import { auth, db } from '../config'

const USERS_COLLECTION = 'users'

// Бақайдгирии корбари нав
export const registerUser = async (name, email, password, registrationMethod = 'email') => {
  const usersRef = collection(db, USERS_COLLECTION)
  
  // Тафтиш кардани, ки оё корбар аллакай мавҷуд аст
  // Тафтиш бо emailUser
  const q1 = query(usersRef, where('emailUser', '==', email))
  const querySnapshot1 = await getDocs(q1)
  
  if (!querySnapshot1.empty) {
    throw new Error('Ин email аллакай аз қайд гузаштааст.')
  }
  
  // Тафтиш бо email (барои корбарони қадима)
  const q2 = query(usersRef, where('email', '==', email))
  const querySnapshot2 = await getDocs(q2)
  
  if (!querySnapshot2.empty) {
    throw new Error('Ин email аллакай аз қайд гузаштааст.')
  }
  
  // Эҷоди корбари нав дар Firebase Authentication
  const credential = await createUserWithEmailAndPassword(auth, email, password)
  const uid = credential.user.uid

  // Таъин кардани майдонҳо
  const now = new Date()
  const defaultImageUrl = 'https://firebasestorage.googleapis.com/v0/b/markazi-khirad-a8ec9.appspot.com/o/logo.png?alt=media&token=a027bda0-2d89-4b7c-85fc-14407b780999'

  const userRef = doc(db, USERS_COLLECTION, uid)
  await setDoc(
    userRef,
    {
      // Майдонҳои зарурӣ барои мувофиқат бо структураи база
      emailUser: email, // (ҳатмӣ) аз майдони email
      idUser: uid, // (ҳатмӣ) ба таври автомати таъин карда мешавад
      imageUser: defaultImageUrl, // ба таври автомати суроғаи logo
      infoUser: '', // (ихтиёрӣ) холи
      nameUser: name, // (ҳатмӣ) аз майдони name
      passwordUser: password, // (ҳатмӣ) аз майдони password
      phoneUser: '', // (ихтиёрӣ) холи
      status: 'User', // (ҳатмӣ) ба таври автомати "User"
      createdAt: now, // (ҳатмӣ) санаи бақайдгирӣ
      updatedAt: null, // (ҳатмӣ) санаи таҳрири маълумотҳои профил, ҳангоми регистратсия холи
      
      // Майдонҳои зарурӣ барои Firebase Authentication
      registrationMethod, // Намуди бақайдгирӣ: 'email', 'google', 'telegram', 'facebook', ва ғ.
    },
    { merge: true }
  )

  // Барои осонӣ userId-ро дар localStorage нигоҳ медорем
  localStorage.setItem('userId', uid)

  return uid
}

// Ворид шудан
export const loginUser = async (email, password) => {
  const credential = await signInWithEmailAndPassword(auth, email, password)
  const uid = credential.user.uid
  localStorage.setItem('userId', uid)
  return uid
}

// Ворид шудан бо Email, Telegram Username ё NameUser
export const loginUserFlexible = async (identifier, passwordUser) => {
  const usersRef = collection(db, USERS_COLLECTION)
  const trimmedIdentifier = identifier.trim()
  const cleanIdentifier = identifier.startsWith('@') ? identifier.substring(1) : identifier
  
  console.log('🔍 Тафтиш кардани корбар:')
  console.log('  - Identifier воридшуда:', identifier)
  console.log('  - trimmedIdentifier:', trimmedIdentifier)
  console.log('  - cleanIdentifier (бе @):', cleanIdentifier)
  
  // Гирифтани ҳамаи корбарон аз Firestore
  const allUsersSnapshot = await getDocs(usersRef)
  console.log(`  - Ҳамаи корбарон дар база: ${allUsersSnapshot.docs.length} корбар`)
  
  let foundUser = null
  
  // 1. Аввал emailUser-ро тафтиш кунем (агар identifier email бошад)
  if (identifier.includes('@')) {
    console.log('  📧 Тафтиш бо emailUser...')
    for (const doc of allUsersSnapshot.docs) {
      const userDataItem = doc.data()
      const userId = doc.id
      
      if (userDataItem.emailUser) {
        const emailUser = userDataItem.emailUser.trim().toLowerCase()
        const identifierEmail = trimmedIdentifier.trim().toLowerCase()
        
        console.log(`  - Корбар ${userId}: emailUser = "${userDataItem.emailUser}"`)
        
        if (emailUser === identifierEmail) {
          console.log(`  ✅ Пайдо шуд бо emailUser!`)
          foundUser = { doc, data: userDataItem }
          break
        }
      }
    }
  }
  
  // 2. Агар бо emailUser наёфтем, nameUser-ро тафтиш кунем
  if (!foundUser) {
    console.log('  👤 Тафтиш бо nameUser...')
    for (const doc of allUsersSnapshot.docs) {
      const userDataItem = doc.data()
      const userId = doc.id
      
      if (userDataItem.nameUser) {
        const nameUser = userDataItem.nameUser.trim()
        // Пок кардани emoji ва аломатҳои дигар
        const nameUserClean = nameUser
          .replace(/[\u{1F300}-\u{1F9FF}]/gu, '') // Emoji
          .replace(/[\u{2000}-\u{206F}]/gu, '') // Punctuation
          .trim()
        const identifierClean = trimmedIdentifier.trim()
        
        console.log(`  - Корбар ${userId}: nameUser = "${nameUser}" (clean: "${nameUserClean}")`)
        
        // Тафтиш кардани бо мувофиқати қисмӣ
        const nameUserLower = nameUserClean.toLowerCase()
        const identifierLower = identifierClean.toLowerCase()
        
        if (nameUserLower === identifierLower) {
          console.log(`  ✅ Пайдо шуд бо nameUser (баробар)!`)
          foundUser = { doc, data: userDataItem }
          break
        } else if (nameUserLower.includes(identifierLower)) {
          console.log(`  ✅ Пайдо шуд бо nameUser (nameUser дорои identifier аст)!`)
          foundUser = { doc, data: userDataItem }
          break
        } else if (identifierLower.includes(nameUserLower)) {
          console.log(`  ✅ Пайдо шуд бо nameUser (identifier дорои nameUser аст)!`)
          foundUser = { doc, data: userDataItem }
          break
        } else {
          // Тафтиш кардани бо қисмҳои ном
          const nameParts = nameUserClean.split(/\s+/).filter(part => part.length > 0)
          const identifierParts = identifierClean.split(/\s+/).filter(part => part.length > 0)
          
          // Санҷидани, ки оё ҳамаи қисмҳои identifier дар nameUser мавҷуданд
          const allPartsMatch = identifierParts.every(part => 
            nameParts.some(namePart => namePart.toLowerCase() === part.toLowerCase())
          )
          
          if (allPartsMatch && identifierParts.length > 0) {
            console.log(`  ✅ Пайдо шуд бо nameUser (қисмҳо мувофиқат мекунанд)!`)
            foundUser = { doc, data: userDataItem }
            break
          }
        }
      }
    }
  }
  
  // 3. Агар бо nameUser наёфтем, telegramUsername-ро тафтиш кунем
  if (!foundUser) {
    console.log('  📱 Тафтиш бо telegramUsername...')
    for (const doc of allUsersSnapshot.docs) {
      const userDataItem = doc.data()
      const userId = doc.id
      
      if (userDataItem.telegramUsername) {
        const telegramUser = userDataItem.telegramUsername.trim()
        const cleanTelegramUser = telegramUser.startsWith('@') ? telegramUser.substring(1) : telegramUser
        
        console.log(`  - Корбар ${userId}: telegramUsername = "${telegramUser}" (clean: "${cleanTelegramUser}")`)
        
        // Санҷидани, ки оё telegramUsername бо cleanIdentifier баробар аст ё оғоз мешавад
        if (cleanTelegramUser === cleanIdentifier || 
            cleanTelegramUser.startsWith(cleanIdentifier + ' ')) {
          console.log(`  ✅ Пайдо шуд бо telegramUsername!`)
          foundUser = { doc, data: userDataItem }
          break
        }
      }
    }
  }
  
  if (!foundUser) {
    console.log('  ❌ Корбар пайдо нашуд!')
    throw new Error('Номи корбар ё парол нодуруст аст.')
  }

  // Гирифтани маълумоти корбар
  const userData = foundUser.data
  console.log('  ✅ Корбар пайдо шуд!')
  console.log('  - passwordUser:', userData.passwordUser ? 'мавҷуд аст' : 'мавҷуд нест')

  // Санҷидани парол танҳо аз passwordUser
  if (!userData.passwordUser || userData.passwordUser !== passwordUser) {
    console.log('  ❌ Парол нодуруст аст!')
    console.log('  - Пароли воридшуда:', passwordUser)
    console.log('  - Пароли дар база:', userData.passwordUser)
    throw new Error('Номи корбар ё парол нодуруст аст.')
  }

  // Ворид шудан бо emailUser ва пароли Firebase Authentication
  // Агар emailUser мавҷуд бошад, онро истифода барем, агар не, email-ро
  const userEmail = userData.emailUser || userData.email
  const userPassword = userData.passwordUser || userData.password
  
  if (!userEmail || !userPassword) {
    console.log('  ❌ Email ё password дар база мавҷуд нест!')
    console.log('  - emailUser:', userData.emailUser)
    console.log('  - email:', userData.email)
    console.log('  - password:', userData.password)
    console.log('  - passwordUser:', userData.passwordUser)
    
    // Агар emailUser ё password мавҷуд набошад, аммо idUser мавҷуд бошад, онро истифода барем
    if (userData.idUser) {
      console.log('  ⚠️ Воридшавӣ бо Firebase Authentication муваффақ нашуд, аммо idUser мавҷуд аст')
      console.log('  - idUser:', userData.idUser)
      localStorage.setItem('userId', userData.idUser)
      return userData.idUser
    }
    
    throw new Error('Корбар бо ин ном бақайдгирӣ нашудааст.')
  }

  console.log('  ✅ Воридшавӣ бо Firebase Authentication...')
  console.log('  - Email:', userEmail)
  try {
    const credential = await signInWithEmailAndPassword(auth, userEmail, userPassword)
    const uid = credential.user.uid
    localStorage.setItem('userId', uid)
    console.log('  ✅ Воридшавӣ муваффақ!')
    return uid
  } catch (err) {
    console.log('  ❌ Хатогии Firebase Authentication:', err.message)
    
    // Агар бо Firebase Authentication ворид нашавад, аммо idUser мавҷуд бошад, онро истифода барем
    if (userData.idUser) {
      console.log('  ⚠️ Воридшавӣ бо Firebase Authentication муваффақ нашуд, аммо idUser мавҷуд аст')
      console.log('  - idUser:', userData.idUser)
      localStorage.setItem('userId', userData.idUser)
      return userData.idUser
    }
    
    throw new Error('Email ё парол нодуруст аст.')
  }
}

// Баромадан
export const logoutUser = async () => {
  await signOut(auth)
  localStorage.removeItem('userId')
}


