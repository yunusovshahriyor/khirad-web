import '../styles/Search.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileSearch from './MobileSearch'
import DesktopBooks from './DesktopBooks'

const Search = () => (useIsMobile() ? <MobileSearch /> : <DesktopBooks searchMode />)

export default Search


