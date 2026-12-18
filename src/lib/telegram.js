// Кушодани Telegram аз сайт.
// Пайванди https://t.me/... дар баъзе шабакаҳо (VPN, провайдер) баста аст ва браузер
// «Не удается получить доступ к сайту» нишон медиҳад. Аз ин рӯ дар телефон аввал
// мустақиман барномаи Telegram-ро (tg://) мекушоем; t.me танҳо захира аст.

const ua = () => (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '')
const isAndroid = () => /Android/i.test(ua())
const isIOS = () => /iPhone|iPad|iPod/i.test(ua()) ||
  (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const query = ({ start, text }) => {
  const q = []
  if (start) q.push(`start=${encodeURIComponent(start)}`)
  if (text) q.push(`text=${encodeURIComponent(text)}`)
  return q.join('&')
}

export const telegramWebUrl = (domain, opts = {}) => {
  const q = query(opts)
  return `https://t.me/${domain}${q ? `?${q}` : ''}`
}

export const telegramAppUrl = (domain, opts = {}) => {
  const q = query(opts)
  return `tg://resolve?domain=${domain}${q ? `&${q}` : ''}`
}

/** Фармоне, ки корбар метавонад дастӣ ба бот фиристад (агар ҳеҷ пайванд кушода нашавад) */
export const startCommand = (start) => (start ? `/start ${start}` : '/start')

/**
 * Telegram-ро бо бот ё ҳисоб мекушояд.
 * @param {string} domain — номи бот/ҳисоб бе @
 * @param {{start?: string, text?: string}} opts
 * @param {() => void} [onStuck] — агар баъд аз 2.5 сония саҳифа ҳанӯз дар пеш бошад
 *   (Telegram кушода нашуд), даъват мешавад
 */
export const openTelegram = (domain, opts = {}, onStuck) => {
  const web = telegramWebUrl(domain, opts)
  const app = telegramAppUrl(domain, opts)

  if (onStuck) {
    let left = false
    const onHide = () => { if (document.visibilityState === 'hidden') left = true }
    const onBlur = () => { left = true }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('blur', onBlur)
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('blur', onBlur)
      if (!left && document.visibilityState === 'visible') onStuck()
    }, 2500)
  }

  if (isAndroid()) {
    // Chrome: агар Telegram насб бошад — барнома, вагарна худаш ба t.me мегузарад
    const q = query(opts)
    window.location.href =
      `intent://resolve?domain=${domain}${q ? `&${q}` : ''}` +
      `#Intent;scheme=tg;S.browser_fallback_url=${encodeURIComponent(web)};end`
    return
  }

  if (isIOS()) {
    let left = false
    const onHide = () => { if (document.visibilityState === 'hidden') left = true }
    document.addEventListener('visibilitychange', onHide)
    window.location.href = app
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide)
      if (!left) window.location.href = web
    }, 1500)
    return
  }

  // Компютер: t.me худаш пешниҳод мекунад, ки Telegram Desktop кушода шавад
  const w = window.open(web, '_blank', 'noopener,noreferrer')
  if (!w) window.location.href = web
}
