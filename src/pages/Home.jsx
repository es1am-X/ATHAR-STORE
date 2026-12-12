import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { Grid } from '../components/ProductCard'
import { CatIcon } from '../components/Icons'
const Sec = ({ t, children }) => <section><h2>{t}</h2>{children}</section>
const hint = e => /invalid path/i.test(e) ? 'رابط Supabase في Netlify فيه زيادة. يجب أن يكون https://xxxx.supabase.co فقط (بدون /rest/v1 أو / في الآخر).'
  : /invalid api key|jwt/i.test(e) ? 'المفتاح (anon) في إعدادات Netlify غير صحيح، صحّحه ثم أعد النشر (Clear cache and deploy).'
  : /failed to fetch|network/i.test(e) ? 'رابط Supabase غير صحيح أو لا يوجد إنترنت. الرابط الصحيح: https://xxxx.supabase.co بدون أي إضافة.'
  : /schema cache|does not exist/i.test(e) ? 'جدول ناقص: شغّل ملفات SQL بالترتيب في Supabase.'
  : /permission denied|row-level/i.test(e) ? 'صلاحيات الجداول: أعد تشغيل athar-schema.sql.' : ''

export default function Home() {
  const { products, categories, testimonials, faqs, error, loading } = useCatalog()
  const best = products.filter(p => p.bestseller).slice(0, 8)
  const latest = products.slice(0, 8)
  const offers = products.filter(p => p.old_price > p.price).slice(0, 8)
  const none = loading ? 'جارٍ التحميل...' : 'لم تتم إضافة منتجات بعد.'
  return (
    <main className="wrap">
      {error === 'config' && <div className="notice">لم يتم ضبط الاتصال بـ Supabase. انسخ .env.example إلى .env وضع قيمك.</div>}
      {error && error !== 'config' && <div className="notice">تعذر تحميل البيانات: {error}<br /><small>{hint(error)}</small></div>}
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
      {faqs.length > 0 && <Sec t="الأسئلة الشائعة"><div className="faq">{faqs.map(f => <details key={f.id}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</div></Sec>}
    </main>
  )
}
