// Пас аз `vite build`: барои ҳар саҳифа файли HTML-и алоҳида месозад, то
//  1) GitHub Pages ба ҷои 404 рамзи 200 диҳад (books.html → /books, book/<id>.html → /book/<id>);
//  2) Google/Яндекс ва Telegram/WhatsApp/Facebook ном, тавсиф ва муқоваро бубинанд (Open Graph);
//  3) sitemap.xml ва robots.txt пайдо шаванд.
// Агар китобҳо аз база гирифта нашаванд, сохтан қатъ намешавад — танҳо саҳифаҳои асосӣ сохта мешаванд.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { HOME_TITLE, bookTitle, routeTitle } from '../src/lib/pageTitle.js'
import path from 'node:path'

const SITE = 'https://khirad.ru'
const PROJECT = 'markazi-khirad-a8ec9'
const DIST = path.resolve('dist')
const DEFAULT_IMAGE = `${SITE}/og-image.jpg`
const DEFAULT_DESC = 'Китобҳо ва аудиокитобҳо бо забони тоҷикӣ: хонед ва гӯш кунед дар сайт ва барномаи Хирад.'

const STATIC = [
  { route: '/', title: HOME_TITLE, desc: DEFAULT_DESC, priority: '1.0' },
  { route: '/books', title: routeTitle('/books'), desc: 'Рӯйхати пурраи китобҳо ва аудиокитобҳои тоҷикӣ дар Хирад.', priority: '0.9' },
  { route: '/categories', title: routeTitle('/categories'), desc: 'Китобҳо аз рӯи дастабандӣ: адабиёти бадеӣ, рушди шахсӣ, тиҷорат ва дигар.', priority: '0.7' },
  { route: '/authors', title: routeTitle('/authors'), desc: 'Муаллифони китобҳои Хирад ва асарҳои онҳо.', priority: '0.7' },
  { route: '/search', title: routeTitle('/search'), desc: 'Китоб, муаллиф ё мавзӯъро ҷустуҷӯ кунед.', priority: '0.5' },
  { route: '/subscription', title: routeTitle('/subscription'), desc: 'Бо як обуна ба ҳамаи китобҳои пулакии Хирад дастрасӣ пайдо кунед — аз 29 смн дар як моҳ.', priority: '0.6' },
  { route: '/oferta', title: routeTitle('/oferta'), desc: 'Публичная оферта электронной библиотеки «Хирад»: условия доступа к книгам и подписке, оплата, возврат, реквизиты.', priority: '0.3' },
  { route: '/privacy', title: routeTitle('/privacy'), desc: 'Политика конфиденциальности электронной библиотеки «Хирад»: какие данные мы собираем и как их защищаем.', priority: '0.3' },
  { route: '/contact', title: routeTitle('/contact'), desc: 'Савол, пешниҳод ё мушкиле доред? Бо Маркази Хирад тамос гиред.', priority: '0.4' },
  // Саҳифаҳои шахсӣ: 200 бошанд, аммо дар ҷустуҷӯ нишон дода нашаванд
  { route: '/my-books', title: routeTitle('/my-books'), noindex: true },
  { route: '/payment', title: routeTitle('/payment'), noindex: true },
  { route: '/favorites', title: routeTitle('/favorites'), noindex: true },
  { route: '/bookmarks', title: routeTitle('/bookmarks'), noindex: true },
  { route: '/profile', title: routeTitle('/profile'), noindex: true },
  { route: '/notifications', title: routeTitle('/notifications'), noindex: true },
  { route: '/login', title: routeTitle('/login'), noindex: true },
  { route: '/register', title: routeTitle('/register'), noindex: true }
]

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  if (t.length <= n) return t
  const cut = t.slice(0, n - 1)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 20)) + '…'
}

// Формати REST-и Firestore → объекти оддӣ
const decode = (v) => {
  if (!v || typeof v !== 'object') return null
  if ('stringValue' in v) return v.stringValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('booleanValue' in v) return v.booleanValue
  if ('timestampValue' in v) return v.timestampValue
  if ('nullValue' in v) return null
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode)
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]))
  return null
}

const fetchBooks = async () => {
  const out = []
  let token = ''
  for (let i = 0; i < 50; i++) {
    const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/books?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Firestore ${res.status}`)
    const data = await res.json()
    for (const d of data.documents || []) {
      const f = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, decode(v)]))
      out.push({ id: d.name.split('/').pop(), ...f })
    }
    token = data.nextPageToken
    if (!token) break
  }
  return out
}

const isFree = (b) => b.isFree === true || b.isFree === 'true' || Number(b.price) === 0
const isAudio = (b) => Array.isArray(b.audioTracks) && b.audioTracks.length > 0

const page = (template, { route, title, desc, image, type = 'website', noindex, jsonLd, body }) => {
  const url = SITE + (route === '/' ? '/' : route)
  const d = clip(desc || DEFAULT_DESC, 200)
  const head = [
    `<link rel="canonical" href="${esc(url)}" />`,
    noindex ? '<meta name="robots" content="noindex" />' : '',
    `<meta property="og:site_name" content="Хирад" />`,
    `<meta property="og:locale" content="tg_TJ" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(d)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image || DEFAULT_IMAGE)}" />`,
    `<meta name="twitter:card" content="${image ? 'summary' : 'summary_large_image'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(d)}" />`,
    `<meta name="twitter:image" content="${esc(image || DEFAULT_IMAGE)}" />`,
    jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''
  ].filter(Boolean).join('\n    ')

  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(d)}" />`)
    .replace('</head>', `    ${head}\n  </head>`)
    // Матни саҳифа барои ботҳое, ки JavaScript иҷро намекунанд; React онро ҳангоми боршавӣ иваз мекунад
    .replace('<div id="root"></div>', `<div id="root">${body || `<main style="max-width:640px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;color:#15201d"><h1>${esc(title)}</h1><p>${esc(d)}</p></main>`}</div>`)
}

const bookBody = (b, desc) => `<main style="max-width:640px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;color:#15201d">
${b.cover ? `<img src="${esc(b.cover)}" alt="${esc(b.title)}" width="160" style="border-radius:10px" />` : ''}
<h1>${esc(b.title)}</h1>
${b.author ? `<p><b>Муаллиф:</b> ${esc(b.author)}</p>` : ''}
<p>${esc(desc)}</p>
<p><a href="/books">Ҳамаи китобҳо</a></p>
</main>`

const write = async (route, html) => {
  // GitHub Pages /books-ро аз books.html медиҳад (бе редирект ва бо рамзи 200)
  const file = route === '/' ? 'index.html' : `${route.slice(1)}.html`
  const full = path.join(DIST, file)
  await mkdir(path.dirname(full), { recursive: true })
  await writeFile(full, html)
}

const main = async () => {
  const template = await readFile(path.join(DIST, 'index.html'), 'utf8')
  const today = new Date().toISOString().slice(0, 10)
  const sitemap = []

  for (const s of STATIC) {
    await write(s.route, page(template, s))
    if (!s.noindex) sitemap.push({ loc: SITE + s.route, priority: s.priority, lastmod: today })
  }

  let books = []
  try {
    books = await fetchBooks()
  } catch (e) {
    console.warn(`⚠ Китобҳо гирифта нашуданд (${e.message}) — танҳо саҳифаҳои асосӣ сохта шуданд`)
  }

  let count = 0
  for (const b of books) {
    if (!b.title || !/^[A-Za-z0-9_-]+$/.test(b.id)) continue
    // Муқоваҳое, ки ҳанӯз дар Firebase Storage мондаанд, кушода намешаванд (402) — тасвири умумӣ
    b.cover = typeof b.cover === 'string' && /^https:\/\//.test(b.cover) && !/firebasestorage/.test(b.cover) ? b.cover : null
    const kind = isAudio(b) ? (b.urlFile ? 'Китоб ва аудиокитоб' : 'Аудиокитоб') : 'Китоб'
    const lead = `${kind}${b.author ? ` аз ${b.author}` : ''}${isFree(b) ? ' — ройгон' : ''}.`
    const desc = b.description ? `${lead} ${b.description}` : `${lead} Онро дар Хирад хонед${isAudio(b) ? ' ва гӯш кунед' : ''}.`
    const title = bookTitle(b)
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: b.title,
      ...(b.author ? { author: { '@type': 'Person', name: b.author } } : {}),
      ...(b.cover ? { image: b.cover } : {}),
      ...(b.description ? { description: clip(b.description, 500) } : {}),
      ...(b.year ? { datePublished: String(b.year) } : {}),
      ...(b.publisher ? { publisher: { '@type': 'Organization', name: b.publisher } } : {}),
      inLanguage: 'tg',
      url: `${SITE}/book/${b.id}`,
      offers: { '@type': 'Offer', price: isFree(b) ? 0 : Number(b.price) || 0, priceCurrency: 'TJS', availability: 'https://schema.org/InStock' }
    }
    await write(`/book/${b.id}`, page(template, {
      route: `/book/${b.id}`, title, desc, image: b.cover, type: 'book', jsonLd, body: bookBody(b, clip(desc, 600))
    }))
    const updated = String(b.updatedAt || b.createdAt || '').slice(0, 10)
    sitemap.push({ loc: `${SITE}/book/${b.id}`, priority: '0.8', lastmod: /^\d{4}-\d{2}-\d{2}$/.test(updated) ? updated : today })
    count++
  }

  await writeFile(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`)
  await writeFile(path.join(DIST, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /book/*/read

Sitemap: ${SITE}/sitemap.xml
`)

  // Саҳифаи 404 (барои роҳҳои дигар) ҳамон барнома аст, аммо дар ҷустуҷӯ нишон дода нашавад
  await writeFile(path.join(DIST, '404.html'), template.replace('</head>', '    <meta name="robots" content="noindex" />\n  </head>'))

  // Service worker: рӯйхати ҳамаи файлҳои JS/CSS-и ин версия барои кори бе интернет
  const assets = (await readdir(path.join(DIST, 'assets'))).filter((f) => /\.(js|css)$/.test(f)).sort()
  const swPath = path.join(DIST, 'sw.js')
  const sw = await readFile(swPath, 'utf8')
  const buildId = createHash('sha1').update(assets.join('|')).digest('hex').slice(0, 10)
  const swOut = sw
    .replace("const BUILD_ID = 'dev';", `const BUILD_ID = '${buildId}';`)
    .replace('const PRECACHE_ASSETS = [];', `const PRECACHE_ASSETS = ${JSON.stringify(assets.map((f) => `/assets/${f}`))};`)
  if (swOut === sw) throw new Error('sw.js: ҷои рӯйхати файлҳо ёфт нашуд')
  await writeFile(swPath, swOut)

  console.log(`✓ prerender: ${STATIC.length} саҳифаи асосӣ, ${count} китоб, sitemap бо ${sitemap.length} пайванд, ${assets.length} файл барои офлайн`)
}

main().catch((e) => { console.error(e); process.exit(1) })
