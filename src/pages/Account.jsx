import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth, arErr } from '../lib/auth'
import { supabase } from '../lib/supabase'

const ST = { new: 'جديد', review: 'قيد المراجعة', paid: 'مدفوع', processing: 'قيد التنفيذ', completed: 'مكتمل', cancelled: 'ملغي' }

export default function Account() {
  const { user, profile, ready, signOut, updateProfile } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ full_name: '', phone: '' })
  const [orders, setOrders] = useState([])
  const [msg, setMsg] = useState({ t: '', ok: false })
  useEffect(() => { if (profile) setF({ full_name: profile.full_name || '', phone: profile.phone || '' }) }, [profile])
  useEffect(() => {
    if (!user) return
    supabase.from('orders').select('id,order_number,status,total,created_at,order_items(product_name,quantity,delivered_content)').order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setOrders(data || []))
  }, [user])
  if (!ready) return <main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>جارٍ التحميل...</div></main>
  if (!user) return <Navigate to="/login" replace />

  async function save(e) {
    e.preventDefault()
    const r = await updateProfile({ full_name: f.full_name.trim(), phone: f.phone.trim() })
    setMsg(r.error ? { t: arErr(r.error), ok: false } : { t: 'تم حفظ بياناتك', ok: true })
  }
  return (
    <main className="wrap acct">
      <h1>حسابي</h1>
      <div className="acct-grid">
        <form className="auth-box" onSubmit={save}>
          <div className="acct-mail" dir="ltr">{user.email}</div>
          {profile && profile.role === 'admin' && <div className="auth-msg ok">حساب مدير: التحكم الكامل من برنامج ATHAR BUSINESS</div>}
          <label>الاسم<input value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} maxLength={80} /></label>
          <label>الهاتف<input value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} dir="ltr" maxLength={30} /></label>
          {msg.t && <div className={'auth-msg ' + (msg.ok ? 'ok' : 'bad')}>{msg.t}</div>}
          <button className="btn">حفظ</button>
          <button type="button" className="btn ghost" onClick={async () => { await signOut(); nav('/') }}>تسجيل الخروج</button>
        </form>
        <section className="auth-box"><h2>طلباتي</h2>
          {orders.length ? orders.map(o => <div key={o.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
            <div className="acct-order" style={{ border: 0, padding: 0 }}><b>{o.order_number}</b><span>{ST[o.status] || o.status}</span><span>{Number(o.total).toFixed(2)}</span><small>{String(o.created_at).slice(0, 10)}</small></div>
            {(o.order_items || []).map((it, i) => <div key={i} style={{ fontSize: 13, color: 'var(--muted)' }}>{it.product_name} × {it.quantity}{it.delivered_content && <pre className="deliv">{it.delivered_content}</pre>}</div>)}
          </div>)
            : <div className="empty">لا توجد طلبات بعد.</div>}
        </section>
      </div>
    </main>
  )
}
