import { useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { useCatalog } from '../lib/catalog'
import { money } from '../lib/util'
import { Close } from './Icons'
export default function CartDrawer() {
  const { cart, open, setOpen, change } = useCart()
  const nav = useNavigate()
  const { products } = useCatalog()
  const items = Object.entries(cart).map(([id, q]) => ({ p: products.find(x => x.id === id), q })).filter(x => x.p)
  const total = items.reduce((s, x) => s + x.p.price * x.q, 0)
  return (
    <div id="drawer" className={open ? 'open' : ''}>
      <div className="ov" onClick={() => setOpen(false)} />
      <div className="pn">
        <div className="row"><b>السلة</b><button className="ibtn" onClick={() => setOpen(false)} aria-label="إغلاق"><Close /></button></div>
        {items.length ? <>
          {items.map(({ p, q }) => (
            <div className="row" key={p.id}><div>{p.name}<br /><span className="price">{money(p.price)}</span></div>
              <div className="qty"><button onClick={() => change(p.id, 1)}>+</button> {q} <button onClick={() => change(p.id, -1)}>−</button></div></div>
          ))}
          <div className="row"><b>الإجمالي</b><b className="price">{money(total)}</b></div>
          <button className="btn" style={{ width: '100%' }} onClick={() => { setOpen(false); nav('/checkout') }}>إتمام الطلب</button>
        </> : <div className="empty">السلة فارغة.</div>}
      </div>
    </div>
  )
}
