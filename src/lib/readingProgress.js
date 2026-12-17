// Пешрафти хониш ва гӯш кардан дар ҳамин браузер (localStorage)

const READ_KEY = 'khirad-reading-progress'
const AUDIO_KEY = 'khirad-audio-positions' // ниг. MobileAudioPlayer
const MAX_ENTRIES = 60

const readJson = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {} } catch { return {} }
}

export const readPdfProgress = (bookId) => readJson(READ_KEY)[bookId] || null

export const savePdfProgress = (bookId, page, total) => {
  if (!bookId || !(page > 0) || !(total > 0)) return
  try {
    const all = readJson(READ_KEY)
    all[bookId] = { page, total, at: Date.now() }
    const trimmed = Object.entries(all)
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, MAX_ENTRIES)
    localStorage.setItem(READ_KEY, JSON.stringify(Object.fromEntries(trimmed)))
  } catch { /* холӣ */ }
}

/**
 * Китобҳое, ки корбар оғоз кардааст (PDF ва аудио), навтарин аввал.
 * @returns {{ bookId: string, kind: 'pdf'|'audio', page?: number, total?: number, trackId?: string, at: number }[]}
 */
export const readingHistory = () => {
  const out = new Map()
  Object.entries(readJson(READ_KEY)).forEach(([bookId, v]) => {
    if (v && v.at) out.set(bookId, { bookId, kind: 'pdf', page: v.page, total: v.total, at: v.at })
  })
  Object.entries(readJson(AUDIO_KEY)).forEach(([bookId, v]) => {
    if (!v || !v.at) return
    const prev = out.get(bookId)
    if (!prev || v.at > prev.at) out.set(bookId, { bookId, kind: 'audio', trackId: v.trackId, time: v.time, at: v.at })
  })
  return [...out.values()].sort((a, b) => b.at - a.at)
}
