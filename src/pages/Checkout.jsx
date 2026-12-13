import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { useCatalog } from '../lib/catalog'
import { money } from '../lib/util'

const ERR = { login_required: 'سجّل الدخول أولاً', blocked: 'تم تعطيل حسابك، تواصل مع الدعم', empty_cart: 'السلة فارغة', bad_contact: 'اكتب اسمك ورقم هاتف صحيحاً',
  bad_payment: 'اختر طريقة الدفع', coupon_invalid: 'الكوبون غير صالح أو منتهي', coupon_min_order: 'قيمة الطلب أقل من الحد الأدنى لهذا الكوبون',
  too_many_orders: 'طلبات كثيرة خلال ساعة، حاول لاحقاً', bad_qty: 'كمية غير صحيحة', insufficient_balance: 'رصيد المحفظة غير كافٍ، اشحنها أو اختر طريقة دفع أخرى',
  phone_not_verified: 'وثّق رقم هاتفك أولاً من صفحة «حسابي» لاستخدام المحفظة' }
const errText = m => {
  m = m || ''
  if (m.startsWith('unavailable')) return 'أحد المنتجات لم يعد متوفراً: ' + m.split(':')[1]
  if (m.startsWith('out_of_codes')) return 'نفدت أكواد أحد المنتجات للتو، حاول لاحقاً: ' + m.split(':')[1]
  return ERR[m] || 'تعذر إتمام الطلب، حاول مرة أخرى'
}

export default function Checkout() {
  const { user, profile, ready } = useAuth()
  const { cart, clear } = useCart()
  const { products } = useCatalog()
  const [methods, setMethods] = useState([])
  const [pay, setPay] = useState('')
  const [balance, setBalance] = useState(0)
  const [f, setF] = useState({ name: '', phone: '', email: '' })
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState('')
  const [quote, setQuote] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)

  const items = Object.entries(cart).map(([id, q]) => ({ p: products.find(x => x.id === id), q })).filter(x => x.p)
  const payload = items.map(x => ({ id: x.p.id, qty: x.q }))
  const key = JSON.stringify(payload) + '|' + applied
  const verified = !!(profile && profile.phone_verified)

  useEffect(() => {
    supabase.from('payment_methods').select('*').eq('is_enabled', true).order('sort_order')
      .then(({ data }) => { setMethods(data || []); if (data && data[0]) setPay(p => p || data[0].id) })
  }, [])
  useEffect(() => {
    if (!user) return
    setF(v => ({ ...v, name: v.name || (profile && profile.full_name) || '', phone: v.phone || (profile && profile.phone) || '', email: v.email || user.email || '' }))
    supabase.from('wallets').select('balance').eq('user_id', user.id).maybeSingle().then(({ data }) => setBalance(data ? Number(data.balance) : 0))
  }, [user, profile])
  useEffect(() => {
    if (!payload.length) { setQuote(null); return }
    supabase.rpc('quote_order', { p_items: payload, p_coupon: applied || null }).then(({ data, error }) => {
      if (error) { setErr(errText(error.message)); setQuote(null) } else { setQuote(data); if (applied && data.coupon_error) setErr(errText(data.coupon_error)) }
    })
  }, [key]) // eslint-disable-line

  if (done) {
    return <main className="wrap"><div className="auth-box" style={{ maxWidth: 520 }}>
      <h1>{done.wallet ? 'تم الدفع من محفظتك' : 'تم استلام طلبك'}</h1>
      <div className="auth-msg ok">رقم الطلب: <b dir="ltr">{done.order_number}</b> · الإجمالي: <b>{money(Number(done.total))}</b></div>
      {done.wallet ? <p style={{ margin: 0 }}>{done.status === 'completed' ? 'تم تسليم طلبك تلقائياً. افتح «حسابي» لترى الكود أو بيانات المنتج.' : 'تم الدفع. سنسلّمك منتجك قريباً في «حسابي».'}</p> : <>
        <h2>طريقة الدفع: {done.payment.name}</h2>
        {done.payment.account_info && <div className="acct-mail" dir="auto">{done.payment.account_info}</div>}
        {done.payment.instructions && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{done.payment.instructions}</p>}
        <p className="sup-hint">بعد الدفع أرسل إيصال التحويل عبر زر الدعم أو واتساب وسنؤكد طلبك ونسلّمك المنتج في «حسابي».</p></>}
      <Link className="btn" to="/account">متابعة طلباتي</Link>
    </div></main>
  }
  if (!ready) return <main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>جارٍ التحميل...</div></main>
  if (!items.length) return <main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>السلة فارغة. <Link to="/store">تصفح المتجر</Link></div></main>
  if (!user) return <main className="wrap"><div className="auth-box"><h1>أكمل طلبك</h1><p>سجّل الدخول أو أنشئ حساباً (تأخذ دقيقة) لنتمكن من تسليم منتجك في حسابك.</p><Link className="btn" to="/login?next=/checkout">تسجيل الدخول / إنشاء حساب</Link></div></main>

  const set = k => e => setF({ ...f, [k]: e.target.value })
  const useWallet = pay === 'wallet'
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (!pay) return setErr('اختر طريقة الدفع')
    setBusy(true)
    const { data, error } = await supabase.rpc('create_order', { p_name: f.name, p_phone: f.phone, p_email: f.email, p_payment: useWallet ? null : pay, p_coupon: applied || null, p_items: payload, p_use_wallet: useWallet })
    setBusy(false)
    if (error) return setErr(errText(error.message))
    clear(); setDone(data)
  }
  const m = methods.find(x => x.id === pay)
  const noMethod = !methods.length && !verified
  return (
    <main className="wrap"><form className="auth-box" style={{ maxWidth: 560 }} onSubmit={submit}>
      <h1>إتمام الطلب</h1>
      {items.map(({ p, q }) => <div className="acct-order" key={p.id}><span>{p.name} × {q}</span><b>{money(p.price * q)}</b></div>)}
      <label>الاسم<input required value={f.name} onChange={set('name')} maxLength={80} /></label>
      <label>الهاتف (واتساب)<input required value={f.phone} onChange={set('phone')} dir="ltr" maxLength={30} /></label>
      <label>البريد (اختياري)<input type="email" value={f.email} onChange={set('email')} dir="ltr" /></label>
      <label>طريقة الدفع
        {noMethod ? <span className="auth-msg bad">لا توجد طرق دفع مفعّلة حالياً، تواصل معنا عبر الدعم.</span>
          : <select value={pay} onChange={e => setPay(e.target.value)}>
            {verified && <option value="wallet">المحفظة (الرصيد: {money(balance)})</option>}
            {methods.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</label>
      {!verified && <div className="sup-hint">لاستخدام المحفظة (تسليم فوري) وثّق رقمك من <Link to="/account">حسابي</Link>.</div>}
      {useWallet && quote && Number(quote.total) > balance && <div className="auth-msg bad">رصيدك أقل من إجمالي الطلب.</div>}
      {!useWallet && m && (m.account_info || m.instructions) && <div className="auth-msg ok" style={{ whiteSpace: 'pre-wrap' }}>{m.account_info}{m.account_info && m.instructions ? '\n' : ''}{m.instructions}</div>}
      <div className="sup-row"><input placeholder="كود الخصم (اختياري)" value={code} onChange={e => setCode(e.target.value)} dir="ltr" />
        <button type="button" className="btn ghost" onClick={() => { setErr(''); setApplied(code.trim()) }}>تطبيق</button></div>
      {quote && <div className="acct-order" style={{ flexDirection: 'column', gap: 4 }}>
        <span>المجموع: {money(Number(quote.subtotal))}</span>
        {Number(quote.discount) > 0 && <span style={{ color: '#2e7d4f' }}>الخصم ({quote.coupon}): -{money(Number(quote.discount))}</span>}
        <b>الإجمالي: {money(Number(quote.total))}</b></div>}
      {err && <div className="auth-msg bad" role="alert">{err}</div>}
      <button className="btn" disabled={busy || noMethod}>{busy ? 'جارٍ إرسال الطلب...' : useWallet ? 'ادفع من المحفظة' : 'تأكيد الطلب'}</button>
    </form></main>
  )
}
