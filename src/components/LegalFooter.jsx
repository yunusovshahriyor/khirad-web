import { Link } from 'react-router-dom'
import { SELLER } from '../lib/seller'
import '../styles/Legal.css'

// Поёни сайт: реквизитҳои фурӯшанда ва ҳуҷҷатҳо (талаби ЮKassa)
const LegalFooter = ({ compact = false }) => (
  <footer className="legal-footer">
    <p>
      <Link to="/oferta">Публичная оферта</Link>
      <Link to="/privacy">Конфиденциальность</Link>
      <Link to="/contact">Контакты</Link>
      <Link to="/subscription">Тарифы</Link>
    </p>
    {!compact && (SELLER.name || SELLER.inn) && (
      <p>
        {SELLER.name}{SELLER.inn ? `, ИНН ${SELLER.inn}` : ''} · плательщик налога на профессиональный доход
      </p>
    )}
    <p>© {new Date().getFullYear()} Хирад · khirad.ru</p>
  </footer>
)

export default LegalFooter
