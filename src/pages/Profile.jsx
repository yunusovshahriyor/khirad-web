import '../styles/Profile.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileProfile from './MobileProfile'
import DesktopProfile from './DesktopProfile'

const Profile = () => (useIsMobile() ? <MobileProfile /> : <DesktopProfile />)

export default Profile

