// Маълумоти фурӯшанда (самозанятый) барои оферта, поёни сайт ва ЮKassa.
// Ин маълумот дар сайт барои ҳама нишон дода мешавад — танҳо он чизеро нависед, ки бояд кушода бошад.
export const SELLER = {
  name: '',   // ФИО пурра, масалан: 'Иванов Иван Иванович'
  inn: '',    // ИНН-и самозанятый (12 рақам)
  email: '',  // почтаи тамос
  phone: '',  // телефони тамос
  telegram: 'shahriyor_yunusov'
}

export const OFFER_DATE = '18 декабря 2026 г.'

export const sellerReady = () => Boolean(SELLER.name && SELLER.inn)
