import '../styles/Home.css'
import DesktopHome from './DesktopHome'
import MobileHome from './MobileHome'
import useIsMobile from '../hooks/useIsMobile'

// Дар телефон саҳифаи асосии мобилӣ, дар компютер саҳифаи «китобхонаи гарм»
const Home = () => (useIsMobile() ? <MobileHome /> : <DesktopHome />)

export default Home
