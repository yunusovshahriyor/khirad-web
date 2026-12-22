import { useEffect, useState } from 'react'
import { getAllBooks } from '../../firebase/services/booksService'
import { hasCover } from './Desk'
import '../../styles/Desk.css'

// Панели чапи саҳифаҳои воридшавӣ ва бақайдгирӣ (танҳо компютер)
const AuthAside = ({ title, text }) => {
  const [covers, setCovers] = useState([])
  const [count, setCount] = useState(0)
  useEffect(() => {
    getAllBooks().then((all) => {
      const list = Array.isArray(all) ? all : []
      setCount(list.length)
      setCovers(list.filter(hasCover).sort((a, b) => (Number(b.reads) || 0) - (Number(a.reads) || 0)).slice(0, 5))
    }).catch(() => {})
  }, [])
  return (
    <aside className="kd-auth-aside" aria-hidden="true">
      <div className="kd-auth-fan">
        {covers.map((b, i) => <img key={b.id} src={b.cover} alt="" style={{ '--i': i - 2 }} onError={(e) => { e.currentTarget.style.display = 'none' }} />)}
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      <ul>
        {count > 0 && <li>{count} китоб ва аудиокитоб</li>}
        <li>Як ҳисоб — дар сайт ва барномаи Android</li>
        <li>Пешрафти мутолиа ҳамеша нигоҳ дошта мешавад</li>
      </ul>
    </aside>
  )
}

export default AuthAside
