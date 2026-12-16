import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/config'
import {
  getNotifications,
  getReadKeys,
  isNotificationRead,
  onNotificationsRead
} from '../firebase/services/notificationsService'

// Шумораи огоҳиномаҳои хонданашуда барои нишони зангӯла
const useUnreadNotifications = () => {
  const [items, setItems] = useState([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      getNotifications(user?.uid)
        .then((list) => { if (!cancelled) setItems(list) })
        .catch(() => {})
    })
    const off = onNotificationsRead(() => setVersion((v) => v + 1))
    return () => { cancelled = true; unsubscribe(); off() }
  }, [])

  // version барои аз нав ҳисоб кардан пас аз «хондашуда» шудан
  void version
  const readKeys = getReadKeys()
  return items.filter((n) => !isNotificationRead(n, readKeys)).length
}

export default useUnreadNotifications
