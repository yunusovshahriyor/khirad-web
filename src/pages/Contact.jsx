import '../styles/Contact.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileContact from './MobileContact'
import DesktopContact from './DesktopContact'

const Contact = () => (useIsMobile() ? <MobileContact /> : <DesktopContact />)

export default Contact
