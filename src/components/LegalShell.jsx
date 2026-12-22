import { useNavigate } from 'react-router-dom'
import useIsMobile from '../hooks/useIsMobile'
import '../styles/MobileHome.css'
import '../styles/Legal.css'

// Ҳуҷҷатҳои ҳуқуқӣ (оферта, махфият): дар телефон — экрани барнома бо сарлавҳа ва «Бозгашт»
const LegalShell = ({ title, children }) => {
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  if (!isMobile) return <div className="legal-page">{children}</div>
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }))
  return (
    <div className="mobile-home legal-m">
      <header className="legal-topbar">
        <button type="button" className="legal-back" onClick={goBack} aria-label="Бозгашт">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h1>{title}</h1>
        <span className="legal-topbar-spacer" />
      </header>
      <div className="legal-m-wrap">{children}</div>
    </div>
  )
}

export default LegalShell
