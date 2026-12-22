// Унвони варақа (title) барои ҳамаи саҳифаҳо — як қолаб: «Саҳифа | Хирад».
// Ҳамин қоидаҳо дар scripts/prerender.mjs низ истифода мешаванд, то унвони
// Google ва унвони браузер якхела бошанд.

export const SITE_NAME = 'Хирад'
export const HOME_TITLE = 'Хирад — китобҳо ва аудиокитобҳо бо забони тоҷикӣ'
const MAX = 65 // Google унвонҳои дарозтарро бурида нишон медиҳад

export const withSite = (text) => (text ? `${text} | ${SITE_NAME}` : HOME_TITLE)

// «Ном — Муаллиф | Хирад»; агар дароз бошад, муаллиф партофта мешавад
export const bookTitle = (book, prefix = '') => {
  if (!book?.title) return HOME_TITLE
  const name = `${prefix}${book.title}`
  const full = book.author ? `${name} — ${book.author}` : name
  return withSite(withSite(full).length <= MAX ? full : name)
}

const STATIC = {
  '/books': 'Ҳамаи китобҳо',
  '/categories': 'Дастабандиҳо',
  '/authors': 'Муаллифон',
  '/search': 'Ҷустуҷӯи китоб',
  '/subscription': 'Обуна ба ҳамаи китобҳо',
  '/payment': 'Натиҷаи пардохт',
  '/app-login': 'Воридшавӣ',
  '/contact': 'Тамос бо мо',
  '/oferta': 'Публичная оферта',
  '/privacy': 'Политика конфиденциальности',
  '/my-books': 'Китобҳои ман',
  '/favorites': 'Писанддидаҳо',
  '/bookmarks': 'Нигоҳдоштаҳо',
  '/profile': 'Профил',
  '/notifications': 'Огоҳиномаҳо',
  '/login': 'Воридшавӣ',
  '/register': 'Бақайдгирӣ'
}

const MY_BOOKS_TABS = { saved: 'Нигоҳдоштаҳо', history: 'Таърихчаи хондан' }

/** Унвон аз рӯи роҳ ва параметрҳо; барои саҳифаҳои китоб null (онҳо унвонро худашон мегузоранд) */
export const routeTitle = (pathname, search = '') => {
  const p = pathname.replace(/\/+$/, '') || '/'
  if (p.startsWith('/book/')) return null
  if (p === '/') return HOME_TITLE
  const q = new URLSearchParams(search)

  if (p === '/books') {
    const category = q.get('category')
    const author = q.get('author')
    const format = q.get('format')
    // «Китобҳои хориҷӣ» худаш маълум аст; «Психология» → «Психология — китобҳо»
    if (category) return withSite(/китоб/i.test(category) ? category : `${category} — китобҳо`)
    if (author) return withSite(`${author} — ҳамаи китобҳо`)
    if (format === 'audio') return withSite('Аудиокитобҳо')
    if (format === 'free') return withSite('Китобҳои ройгон')
  }
  if (p === '/search' && q.get('q')) return withSite(`«${q.get('q').trim()}» — ҷустуҷӯ`)
  if (p === '/my-books' && MY_BOOKS_TABS[q.get('tab')]) return withSite(MY_BOOKS_TABS[q.get('tab')])

  return STATIC[p] ? withSite(STATIC[p]) : withSite('Саҳифа ёфт нашуд')
}

export const setTitle = (title) => {
  if (typeof document !== 'undefined' && title) document.title = title
}
