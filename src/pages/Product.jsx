import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Grid } from '../components/ProductCard'
import { Heart, Cart } from '../components/Icons'
import { money, discount } from '../lib/util'
export default function Product() {
  const { slug } = useParams()
  const { products, loading } = useCatalog()
  const { add, favs, toggleFav } = useCart()
  const [img, setImg] = useState(null)
  const p = products.find(x => x.slug === slug)
  if (!p) return <main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>{loading ? 'جارٍ التحميل...' : <>المنتج غير موجود. <Link to="/store" style={{ color: 'var(--brand)' }}>العودة للمتجر</Link></>}</div></main>
  const sim = products.filter(x => x.category === p.category && x.id !== p.id).slice(0, 4)
  const main = img || p.images[0]
  return (
    <main className="wrap">
      <div className="pd">
        <div><div className="thumb" style={{ borderRadius: 14 }}>{main ? <img src={main} alt={p.name} /> : 'بدون صورة'}</div>
          <div className="gal">{p.images.map(i => <img key={i} src={i} alt="" onClick={() => setImg(i)} />)}</div></div>
        <div>
          <span className={`tag ${p.available ? 'ok' : 'no'}`}>{p.available ? 'متوفر' : 'غير متوفر'}</span>
          <h1 style={{ margin: '8px 0' }}>{p.name}</h1>
          <div style={{ fontSize: 22 }}><span className="price">{money(p.price)}</span>{discount(p) > 0 && <span className="old">{money(p.old_price)}</span>}</div>
          <p style={{ whiteSpace: 'pre-line' }}>{p.long || p.desc}</p>
          {p.features.length > 0 && <ul>{p.features.map((f, i) => <li key={i}>{f}</li>)}</ul>}
          <button className="btn" disabled={!p.available} onClick={() => add(p.id)}><Cart />أضف للسلة</button>{' '}
          <button className="btn ghost" onClick={() => toggleFav(p.id)}><Heart filled={favs.includes(p.id)} />{favs.includes(p.id) ? 'في المفضلة' : 'أضف للمفضلة'}</button>
        </div>
      </div>
      {sim.length > 0 && <section><h2>منتجات مشابهة</h2><Grid list={sim} empty="" /></section>}
    </main>
  )
}
