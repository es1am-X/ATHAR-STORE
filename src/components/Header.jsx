import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { useAuth } from '../lib/auth'
import { Cart, Heart } from './Icons'
export default function Header() {
  const { count, favs } = useCart()
  const nav = useNavigate()
  const { user } = useAuth()
  return (
    <header><div className="wrap bar">
      <Link to="/" className="logo"><img src="/logo.png" alt="ATHAR STORE أثر ستور" /></Link>
      <nav><Link to="/">الرئيسية</Link><Link to="/store">المتجر</Link></nav>
      <div className="search"><input type="search" placeholder="ابحث عن منتج..." aria-label="بحث"
        onChange={e => nav(`/store?q=${encodeURIComponent(e.target.value)}`, { replace: true })} /></div>
      <button className="ibtn" onClick={() => nav('/favs')} aria-label="المفضلة"><Heart /><span className="badge">{favs.length}</span></button>
      <button className="ibtn" onClick={() => nav(user ? '/account' : '/login')} aria-label={user ? 'حسابي' : 'تسجيل الدخول'}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
        {user && <span className="badge" style={{ background: 'var(--ok, #2E7D4F)' }}>✓</span>}
      </button>
      <CartButton />
    </div></header>
  )
}
function CartButton() {
  const { count, setOpen } = useCart()
  return <button className="ibtn" onClick={() => setOpen(true)} aria-label="السلة"><Cart /><span className="badge">{count}</span></button>
}
