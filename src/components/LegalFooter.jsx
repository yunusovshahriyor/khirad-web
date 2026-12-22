import { Link } from 'react-router-dom'
import '../styles/Legal.css'

// Поёни сайт: пайвандҳо ба ҳуҷҷатҳо. Реквизитҳои фурӯшанда танҳо дар саҳифаи оферта (/oferta)
const LegalFooter = () => (
  <footer className="legal-footer">
    <p>
      <Link to="/oferta">Публичная оферта</Link>
      <Link to="/privacy">Конфиденциальность</Link>
      <Link to="/contact">Контакты</Link>
      <Link to="/subscription">Тарифы</Link>
    </p>
    <p>© {new Date().getFullYear()} Хирад · khirad.ru</p>
  </footer>
)

export default LegalFooter
