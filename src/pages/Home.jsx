import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { Grid } from '../components/ProductCard'
import { CatIcon } from '../components/Icons'
const Sec = ({ t, children }) => <section><h2>{t}</h2>{children}</section>
export default function Home() {
  const { products, categories, testimonials, error, loading } = useCatalog()
  const best = products.filter(p => p.bestseller).slice(0, 8)
  const latest = products.slice(0, 8)
  const offers = products.filter(p => p.old_price > p.price).slice(0, 8)
  const none = loading ? 'جارٍ التحميل...' : 'لم تتم إضافة منتجات بعد.'
  return (
    <main className="wrap">
      {error === 'config' && <div className="notice">لم يتم ضبط الاتصال بـ Supabase. انسخ .env.example إلى .env وضع قيمك.</div>}
      {error && error !== 'config' && <div className="notice">تعذر تحميل البيانات: {error}</div>}
      <div className="hero">
        <div><h1>عالم من الإبداع والخدمات</h1><p className="en">A World of Creativity &amp; Services</p>
          <p>متجر أثر للمنتجات الرقمية والبرمجيات والاشتراكات والتراخيص والخدمات الرقمية.</p>
          <Link className="btn" to="/store">اكتشف المتجر</Link></div>
        <img src="/logo.png" alt="ATHAR STORE" />
      </div>
      <Sec t="الأكثر مبيعاً"><Grid list={best} empty={none} /></Sec>
      <Sec t="أحدث المنتجات"><Grid list={latest} empty={none} /></Sec>
      <Sec t="التصنيفات">{categories.length ? <div className="cats">{categories.map(c => (
        <Link key={c} className="catcard" to={`/store?cat=${encodeURIComponent(c)}`}><span className="ci"><CatIcon name={c} /></span><b>{c}</b><small>{products.filter(p => p.category === c).length} منتج</small></Link>
      ))}</div> : <div className="empty">لا توجد تصنيفات بعد.</div>}</Sec>
      <Sec t="العروض والخصومات"><Grid list={offers} empty="لا توجد عروض حالياً." /></Sec>
      <Sec t="لماذا تختار أثر؟"><div className="why">
        <div><b>منتجات رقمية فقط</b><br />برمجيات وتراخيص واشتراكات وخدمات رقمية.</div>
        <div><b>تسليم إلكتروني</b><br />يتم تسليم المنتج رقمياً بعد تأكيد الدفع.</div>
        <div><b>طرق دفع واضحة</b><br />نعرض فقط وسائل الدفع المفعّلة.</div></div></Sec>
      <Sec t="آراء العملاء">{testimonials.length ? <div className="why">{testimonials.map(t => <div key={t.id}>{t.content}<br /><b>{t.customer_name}</b></div>)}</div> : <div className="empty">ستظهر آراء العملاء هنا.</div>}</Sec>
    </main>
  )
}
