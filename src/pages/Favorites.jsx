import useIsMobile from '../hooks/useIsMobile'
import MobileFavorites from './MobileFavorites'
import DesktopLibrary from './DesktopLibrary'

const Favorites = () => (useIsMobile() ? <MobileFavorites /> : <DesktopLibrary tab="favorites" />)

export default Favorites

