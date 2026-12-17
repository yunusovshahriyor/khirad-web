// Сабти service worker ва нигоҳ доштани ҳодисаи «beforeinstallprompt» (Android/Chrome)
let deferredPrompt = null
const listeners = new Set()

const notify = () => listeners.forEach((fn) => fn(deferredPrompt))

export function onInstallAvailable(fn) {
  listeners.add(fn)
  fn(deferredPrompt)
  return () => listeners.delete(fn)
}

export async function promptInstall() {
  if (!deferredPrompt) return 'unavailable'
  const promptEvent = deferredPrompt
  deferredPrompt = null
  notify()
  promptEvent.prompt()
  const { outcome } = await promptEvent.userChoice
  return outcome
}

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

export function isIos() {
  const ua = window.navigator.userAgent
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document)
}

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    notify()
  })

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
        .catch((err) => console.warn('Service worker сабт нашуд', err))
    })

    // Барномаи насбшуда аз замина бармегардад ва саҳифаро аз нав бор намекунад.
    // Агар версияи нав нашр шуда бошад, ҳангоми бозгашт саҳифаро нав мекунем
    // (танҳо вақте ки аудио намехонад).
    const currentScript = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src')
    let checking = false
    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState !== 'visible' || checking) return
      checking = true
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}?v=${Date.now()}`, { cache: 'no-store' })
        const html = await res.text()
        const latest = html.match(/<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+)"/)?.[1]
        const mine = currentScript()
        const audio = document.querySelector('audio')
        if (latest && mine && latest !== mine && (!audio || audio.paused)) window.location.reload()
      } catch {
        // интернет нест — бо версияи ҳозира идома медиҳем
      } finally {
        checking = false
      }
    })
  }
}
