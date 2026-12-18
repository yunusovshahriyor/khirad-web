// Маълумоти фурӯшанда (самозанятый) барои оферта, поёни сайт ва ЮKassa.
// Ин маълумот дар сайт барои ҳама нишон дода мешавад — танҳо он чизеро нависед, ки бояд кушода бошад.
export const SELLER = {
  name: 'Саторова Лола Усмоновна',
  inn: '780644553237',
  email: 'markazikhirad@gmail.com',
  phone: '+992 93 327 95 96',
  telegram: 'shahriyor_yunusov'
}

export const OFFER_DATE = '18 декабря 2026 г.'

export const sellerReady = () => Boolean(SELLER.name && SELLER.inn)
