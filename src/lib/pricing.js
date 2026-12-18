// Нархи китоб — айнан ҳамон мантиқе, ки барномаи Android (BookPricingHelper.kt),
// панели админ (priceUtils.getBookFinalPrice) ва Cloud Function-и Robokassa истифода мебаранд.
// Майдонҳо дар Firestore: price, isFree, isOnSale ("true"), salePercent ("10%"),
// salePrice (кӯҳна), saleStartDate / saleEndDate (миллисекунд, ҳамчун матн).

// Қурби рубл барои пардохт тавассути ЮKassa (ЮKassa танҳо рубл қабул мекунад)
export const RUB_PER_SMN = 9
export const toRub = (smn) => Math.round((Number(smn) || 0) * RUB_PER_SMN)
export const fmtRub = (smn) => `${toRub(smn).toLocaleString('ru-RU')}\u00a0₽`

const toNumber = (v) => {
  const n = Number.parseFloat(String(v ?? '').trim())
  return Number.isFinite(n) ? n : NaN
}

export const isFreeBook = (book) => book?.isFree === true || !(toNumber(book?.price) > 0)

export const isCurrentlyOnSale = (book, now = Date.now()) => {
  if (String(book?.isOnSale ?? '').trim() !== 'true') return false
  const start = toNumber(book?.saleStartDate)
  const end = toNumber(book?.saleEndDate)
  if (!(start > 0) || !(end > 0)) return false
  return now >= start && now <= end
}

export const parseSalePercent = (salePercent) => {
  const pct = toNumber(String(salePercent ?? '').trim().replace(/%$/, ''))
  return pct >= 1 && pct <= 99 ? pct : null
}

/** Нархе, ки корбар бояд пардохт кунад (смн, бутун) */
export const resolvePurchasePrice = (book) => {
  if (isFreeBook(book)) return 0
  const original = toNumber(book.price)
  if (isCurrentlyOnSale(book)) {
    const pct = parseSalePercent(book.salePercent)
    if (pct != null && original > 0) return Math.round(original * (1 - pct / 100))
    const legacy = toNumber(book.salePrice)
    if (legacy > 0) return legacy
  }
  return original > 0 ? original : 0
}

/** Маълумоти пурра барои намоиш: нархи аслӣ, фоизи тахфиф ва маблағи пардохт */
export const getPriceInfo = (book) => {
  const original = isFreeBook(book) ? 0 : toNumber(book?.price) || 0
  const final = resolvePurchasePrice(book)
  const onSale = final > 0 && final < original
  const discount = onSale ? (parseSalePercent(book.salePercent) ?? Math.round((1 - final / original) * 100)) : 0
  return { original, final, discount, onSale }
}
