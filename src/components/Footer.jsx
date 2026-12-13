import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
const FIELDS = [['phone', 'الهاتف'], ['whatsapp', 'واتساب'], ['email', 'البريد'], ['telegram', 'تيليجرام'], ['instagram', 'انستغرام']]
export default function Footer() {
  const { categories, contact } = useCatalog()
  const rows = FIELDS.filter(([k]) => contact?.[k])
  return (
    <footer><div className="wrap">
      <div className="fgrid">
        <div><img id="flogo" src="/logo.png" alt="ATHAR STORE" /><br /><b style={{ color: 'var(--brand)' }}>عالم من الإبداع والخدمات</b><br />متجر للمنتجات الرقمية والبرمجيات والاشتراكات والتراخيص.</div>
        <div><h4>روابط سريعة</h4><Link to="/">الرئيسية</Link><Link to="/store">المتجر</Link><Link to="/favs">المفضلة</Link><Link to="/terms">الشروط والأحكام</Link><Link to="/privacy">الخصوصية</Link><Link to="/refund">سياسة الاسترجاع</Link></div>
        <div><h4>التصنيفات</h4>{categories.length ? categories.map(c => <Link key={c} to={`/store?cat=${encodeURIComponent(c)}`}>{c}</Link>) : <span>قريباً</span>}</div>
        <div><h4>تواصل معنا</h4>{rows.length ? rows.map(([k, t]) => <span key={k}>{t}: {contact[k]}</span>) : <span>سيتم إضافة معلومات التواصل قريباً</span>}</div>
      </div>
      <div className="fbot">© {new Date().getFullYear()} ATHAR STORE — جميع الحقوق محفوظة</div>
    </div></footer>
  )
}
