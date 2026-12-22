import '../styles/Notifications.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileNotifications from './MobileNotifications'
import DesktopNotifications from './DesktopNotifications'

const Notifications = () => (useIsMobile() ? <MobileNotifications /> : <DesktopNotifications />)

export default Notifications
