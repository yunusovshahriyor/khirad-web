// Мавҷи садо аз худи аудио (Web Audio AnalyserNode).
//
// Эҳтиёт:
// • Танҳо барои файлҳое ки CORS доранд (Yandex Object Storage). Агар аудиои бе CORS
//   аз AudioContext гузарад, браузер онро хомӯш мекунад.
// • Дар iPhone/iPad фаъол намешавад: дар Safari аудиое ки аз AudioContext мегузарад,
//   ҳангоми қулфи экран қатъ мешавад — барои аудиокитоб ин қабул нест.
// • AudioContext танҳо дар дохили ламси корбар сохта мешавад (вагарна «suspended» мемонад
//   ва садо намеояд).

const CORS_HOSTS = new Set(['storage.yandexcloud.net'])

export const corsOk = (url) => {
  try { return CORS_HOSTS.has(new URL(url, window.location.href).host) } catch { return false }
}

const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null

let ctx = null
let analyser = null

export const analyserSupported = () => Boolean(AC) && !isIOS()
export const analyserConnected = () => Boolean(analyser)
export const getAnalyser = () => analyser

// Танҳо аз дохили click/pointer handler даъват шавад
export const ensureAnalyser = (audio) => {
  if (analyser) { resumeAnalyser(); return analyser }
  if (!audio || !analyserSupported()) return null
  const src = audio.currentSrc || audio.src
  if (!src || !corsOk(src) || audio.crossOrigin !== 'anonymous') return null
  try {
    ctx = new AC()
    const node = ctx.createMediaElementSource(audio)
    const a = ctx.createAnalyser()
    a.fftSize = 1024
    a.smoothingTimeConstant = 0.72
    node.connect(a)
    a.connect(ctx.destination)
    analyser = a
    resumeAnalyser()
    return analyser
  } catch (err) {
    console.warn('Мавҷи садо фаъол нашуд:', err)
    return null
  }
}

export const resumeAnalyser = () => {
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => undefined)
}
