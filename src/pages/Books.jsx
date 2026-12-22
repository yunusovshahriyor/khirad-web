import '../styles/Books.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileBooks from './MobileBooks'
import DesktopBooks from './DesktopBooks'

const Books = () => (useIsMobile() ? <MobileBooks /> : <DesktopBooks />)

export default Books
