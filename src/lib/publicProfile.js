// Профили кушода: танҳо ном ва акс (publicProfiles/{uid}) — барои шарҳҳо ва ҷойҳое,
// ки корбари дигар бояд номро бинад. Ҳуҷҷати Users (email, телефон ва ғ.) танҳо
// барои худи корбар ва админ кушода аст. Ҳамин форматро барномаи Android ва бот менависанд.
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../firebase/config'

const TG_FILE = 'api.telegram.org/file/bot' // чунин пайвандҳо токени ботро доранд

export const cleanImage = (url) => {
  const s = String(url || '').trim()
  if (!/^https?:\/\//.test(s) || s.includes(TG_FILE)) return ''
  return s.slice(0, 1000)
}

export const publicFields = (u) => ({
  nameUser: String(u?.nameUser || u?.name || '').trim().slice(0, 100),
  imageUser: cleanImage(u?.imageUser || u?.image)
})

/** Профили кушодаи худи корбарро аз Users/{uid} нав мекунад (агар фарқ дошта бошад) */
export const syncPublicProfile = async (uid) => {
  if (!uid) return
  try {
    const [own, pub] = await Promise.all([
      getDoc(doc(db, 'Users', uid)),
      getDoc(doc(db, 'publicProfiles', uid)).catch(() => null)
    ])
    if (!own.exists()) return
    const want = publicFields(own.data())
    const have = pub?.exists() ? pub.data() : null
    if (have && have.nameUser === want.nameUser && have.imageUser === want.imageUser) return
    await setDoc(doc(db, 'publicProfiles', uid), { ...want, updatedAt: Date.now() })
  } catch (e) {
    console.warn('publicProfiles нав нашуд:', e?.code || e)
  }
}
