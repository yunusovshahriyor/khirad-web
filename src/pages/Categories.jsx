import '../styles/Categories.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileCategories from './MobileCategories'
import DesktopCategories from './DesktopCategories'

const Categories = () => (useIsMobile() ? <MobileCategories /> : <DesktopCategories />)

export default Categories
