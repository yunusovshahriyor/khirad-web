import { useEffect, useState } from 'react'

// Экранҳои аз 1024px хурдтар ҳамчун мобилӣ ҳисобида мешаванд
const QUERY = '(max-width: 1023.98px)'

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(QUERY).matches
  )

  useEffect(() => {
    const mql = window.matchMedia(QUERY)
    const onChange = (e) => setIsMobile(e.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return isMobile
}

export default useIsMobile
