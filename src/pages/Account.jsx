import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth, arErr } from '../lib/auth'
import { useCatalog } from '../lib/catalog'
import { supabase } from '../lib/supabase'
import { money, waDigits } from '../lib/util'

const ST = { new: 'جديد', review: 'قيد المراجعة', paid: 'مدفوع', processing: 'قيد التنفيذ', completed: 'مكتمل', cancelled: 'ملغي' }
const KIND = { topup: 'شحن رصيد', purchase: 'شراء', adjust: 'تعديل' }
const VERR = { bad_phone: 'اكتب رقم هاتف صحيحاً (مع المفتاح)', phone_taken: 'هذا الرقم موثّق لحساب آخر', login_required: 'سجّل الدخول أولاً' }

export default function Account() {
  const { user, profile, ready, signOut, updateProfile, refreshProfile } = useAuth()
  const { contact } = useCatalog()
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: '', phone: '' })
  const [orders, setOrders] = useState([])
  const [wallet, setWallet] = useState(0)
  const [txs, setTxs] = useState([])
  const [msg, setMsg] = useState({ t: '', ok: false })
  const [ver, setVer] = useState(null)
  const [vmsg, setVmsg] = useState('')
  useEffect(() => { if (profile) setF({ full_name: profile.full_name || '', phone: profile.phone || '' }) }, [profile])
  useEffect(() => {
    if (!user) return
    supabase.from('orders').select('id,order_number,status,total,created_at,order_items(product_name,quantity,delivered_content)').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setOrders(data || []))
    supabase.from('wallets').select('balance').eq('user_id', user.id).maybeSingle().then(({ data }) => setWallet(data ? Number(data.balance) : 0))
    supabase.from('wallet_transactions').select('*').order('created_at', { ascending: false }).limit(15).then(({ data }) => setTxs(data || []))
  }, [user])
  if (!ready) return <main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>جارٍ التحميل...</div></main>
  if (!user) return <Navigate to="/login" replace />

  async function save(e) {
    e.preventDefault()
    const r = await updateProfile({ full_name: f.full_name.trim(), phone: f.phone.trim() })
    setMsg(r.error ? { t: arErr(r.error), ok: false } : { t: 'تم حفظ بياناتك', ok: true })
  }
  async function startVerify() {
    setVmsg(''); setVer(null)
    const { data, error } = await supabase.rpc('request_phone_verification', { p_phone: f.phone })
    if (error) return setVmsg(VERR[error.message] || 'تعذر بدء التوثيق، حاول لاحقاً')
    if (data.verified) { await refreshProfile(); return setVmsg('رقمك موثّق بالفعل ✓') }
    setVer(data); await refreshProfile()
  }
  const verified = profile && profile.phone_verified
  const wa = waDigits(contact && contact.whatsapp)
  return (
    <main className="wrap acct">
      <h1>حسابي</h1>
      <div className="acct-grid">
        <div>
          <form className="auth-box" onSubmit={save}>
            <div className="acct-mail" dir="ltr">{user.email}</div>
            {profile && profile.role === 'admin' && <div className="auth-msg ok">حساب مدير: التحكم الكامل من برنامج ATHAR BUSINESS</div>}
            <label>الاسم<input value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} maxLength={80} /></label>
            <label>الهاتف (واتساب)<input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} dir="ltr" maxLength={30} /></label>
            {msg.t && <div className={'auth-msg ' + (msg.ok ? 'ok' : 'bad')}>{msg.t}</div>}
            <button className="btn">حفظ</button>
            <button type="button" className="btn ghost" onClick={async () => { await signOut(); nav('/') }}>تسجيل الخروج</button>
          </form>
          <div className="wallet-box">
            <b>توثيق الهاتف</b>
            {verified ? <div className="auth-msg ok" style={{ marginTop: 8 }}>رقمك موثّق ✓ ويمكنك استخدام المحفظة</div> : <>
              <p style={{ color: 'var(--muted)', fontSize: 14 }}>وثّق رقمك لتتمكن من استخدام المحفظة. احفظ رقمك أعلاه ثم اضغط «ابدأ التوثيق» وأرسل الكود لنا عبر واتساب.</p>
              <button className="btn" type="button" onClick={startVerify}>ابدأ التوثيق</button>
              {ver && <><div className="vcode">{ver.code}</div>
                <p style={{ fontSize: 13 }}>أرسل هذا الكود من رقمك نفسه إلى واتساب المتجر، وسنوثّق حسابك خلال دقائق (صالح {ver.minutes} دقيقة).</p>
                {wa.length > 7 && <a className="btn" href={`https://wa.me/${wa}?text=${encodeURIComponent('كود توثيق رقمي: ' + ver.code)}`} target="_blank" rel="noopener noreferrer">إرسال الكود عبر واتساب</a>}
                <button className="btn ghost" type="button" style={{ marginTop: 6 }} onClick={refreshProfile}>تحقق من التوثيق</button></>}
              {vmsg && <div className="auth-msg bad" style={{ marginTop: 8 }}>{vmsg}</div>}
            </>}
          </div>
        </div>
        <div>
          <section className="auth-box" style={{ margin: '0 0 12px' }}>
            <h2>محفظتي</h2>
            <div className="wallet-bal">{money(wallet)}</div>
            {!verified && <small style={{ color: 'var(--muted)' }}>وثّق رقمك لاستخدام المحفظة. الشحن يتم عبر التواصل معنا بعد التوثيق.</small>}
            {txs.map(t => <div className="acct-order" key={t.id}><span>{KIND[t.kind] || t.kind}{t.note ? ' · ' + t.note : ''}</span><b style={{ color: Number(t.amount) >= 0 ? '#2e7d4f' : '#b3261e' }} dir="ltr">{Number(t.amount) > 0 ? '+' : ''}{Number(t.amount).toFixed(2)}</b></div>)}
          </section>
          <section className="auth-box" style={{ margin: 0 }}><h2>طلباتي</h2>
            {orders.length ? orders.map(o => <div key={o.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
              <div className="acct-order" style={{ border: 0, padding: 0 }}><b>{o.order_number}</b><span>{ST[o.status] || o.status}</span><span>{Number(o.total).toFixed(2)}</span><small>{String(o.created_at).slice(0, 10)}</small></div>
              {(o.order_items || []).map((it, i) => <div key={i} style={{ fontSize: 13, color: 'var(--muted)' }}>{it.product_name} × {it.quantity}{it.delivered_content && <pre className="deliv">{it.delivered_content}</pre>}</div>)}
            </div>) : <div className="empty">لا توجد طلبات بعد.</div>}
          </section>
        </div>
      </div>
    </main>
  )
}
