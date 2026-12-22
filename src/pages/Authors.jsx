import '../styles/Authors.css'
import useIsMobile from '../hooks/useIsMobile'
import MobileAuthors from './MobileAuthors'
import DesktopAuthors from './DesktopAuthors'

const Authors = () => (useIsMobile() ? <MobileAuthors /> : <DesktopAuthors />)

export default Authors
