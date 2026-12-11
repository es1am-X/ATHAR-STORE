import { Link } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { money, discount } from '../lib/util'
import { Heart } from './Icons'
export default function ProductCard({ p }) {
  const { favs, toggleFav, add } = useCart()
  const off = discount(p)
  return (
    <article className="card">
      <Link to={`/product/${p.slug}`} className="thumb">
        {p.images[0] ? <img src={p.images[0]} alt={p.name} loading="lazy" /> : 'بدون صورة'}
        {off > 0 && <span className="off">-{off}%</span>}
        {!p.available && <span className="out">غير متوفر</span>}
      </Link>
      <button className="fav" onClick={() => toggleFav(p.id)} aria-label="مفضلة"><Heart filled={favs.includes(p.id)} /></button>
      <div className="cbody">
        {p.category && <span className="cat">{p.category}</span>}
        <h3><Link to={`/product/${p.slug}`}>{p.name}</Link></h3>
        {p.desc && <p className="sd">{p.desc}</p>}
        <div><span className="price">{money(p.price)}</span>{off > 0 && <span className="old">{money(p.old_price)}</span>}</div>
        <button className="btn" disabled={!p.available} onClick={() => add(p.id)}>{p.available ? 'أضف للسلة' : 'غير متوفر'}</button>
      </div>
    </article>
  )
}
export const Grid = ({ list, empty }) => list.length ? <div className="grid">{list.map(p => <ProductCard key={p.id} p={p} />)}</div> : <div className="empty">{empty}</div>
