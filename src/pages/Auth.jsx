import { useState } from 'react'
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth, arErr } from '../lib/auth'
import { configured } from '../lib/supabase'
import Turnstile, { TURNSTILE_KEY } from '../components/Turnstile'

export default function Auth() {
  const { user, signIn, signUp, resend, resetPassword } = useAuth()
  const nav = useNavigate()
  const [q] = useSearchParams()
  const raw = q.get('next') || ''
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account'
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ email: '', password: '', name: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [unconf, setUnconf] = useState(false)
  const [cap, setCap] = useState('')
  const [msg, setMsg] = useState({ t: '', ok: false })
  const set = k => e => setF({ ...f, [k]: e.target.value })
  if (user) return <Navigate to={next} replace />
  if (!configured) return <main className="wrap"><div className="notice">لم يتم ضبط الاتصال بـ Supabase.</div></main>

  async function submit(e) {
    e.preventDefault(); setMsg({ t: '', ok: false }); setUnconf(false)
    if (TURNSTILE_KEY && !cap) return setMsg({ t: 'أكمل التحقق الأمني أولاً', ok: false })
    if (mode === 'register' && f.phone.replace(/\D/g, '').length < 9) return setMsg({ t: 'اكتب رقم هاتفك (واتساب) بشكل صحيح', ok: false })
    if (mode !== 'login' && mode !== 'reset' && f.password.length < 8) return setMsg({ t: 'كلمة المرور 8 أحرف على الأقل', ok: false })
    setBusy(true)
    let r
    if (mode === 'login') { r = await signIn(f.email, f.password, cap); if (!r.error) nav(next) }
    else if (mode === 'register') {
      if (!f.name.trim()) { setBusy(false); return setMsg({ t: 'اكتب اسمك', ok: false }) }
      r = await signUp(f.email, f.password, f.name, f.phone, cap)
      if (!r.error) {
        if (r.data.session) nav(next)
        else if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) setMsg({ t: 'هذا البريد مسجل مسبقاً. سجّل الدخول أو استعد كلمة المرور.', ok: false })
        else { setUnconf(true); setMsg({ t: 'تم إنشاء الحساب. افتح بريدك (وتفقد البريد المزعج Spam) وفعّل الحساب ثم سجّل الدخول.', ok: true }) }
      }
    } else { r = await resetPassword(f.email, cap); if (!r.error) setMsg({ t: 'أرسلنا رابط استعادة كلمة المرور إلى بريدك.', ok: true }) }
    if (r && r.error) { setMsg({ t: arErr(r.error), ok: false }); if (/not confirmed/i.test(r.error.message || '')) setUnconf(true) }
    setBusy(false); setCap(''); if (window.turnstile) try { window.turnstile.reset() } catch { /* لا شيء */ }
  }
  const titles = { login: 'تسجيل الدخول', register: 'إنشاء حساب', reset: 'استعادة كلمة المرور' }
  return (
    <main className="wrap"><form className="auth-box" onSubmit={submit}>
      <h1>{titles[mode]}</h1>
      {mode === 'register' && <><label>الاسم<input value={f.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
        <label>الهاتف (واتساب)<input required value={f.phone} onChange={set('phone')} autoComplete="tel" dir="ltr" maxLength={30} placeholder="09XXXXXXXX" /></label></>}
      <label>البريد الإلكتروني<input type="email" required value={f.email} onChange={set('email')} autoComplete="email" dir="ltr" /></label>
      {mode !== 'reset' && <label>كلمة المرور<input type="password" required value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} dir="ltr" /></label>}
      <Turnstile onToken={setCap} />
      {msg.t && <div className={'auth-msg ' + (msg.ok ? 'ok' : 'bad')} role="alert">{msg.t}</div>}
      {unconf && <button type="button" className="btn ghost" disabled={busy} onClick={async () => { setBusy(true); const r = await resend(f.email); setMsg(r.error ? { t: arErr(r.error), ok: false } : { t: 'أعدنا إرسال رسالة التفعيل. تفقد البريد والبريد المزعج.', ok: true }); setBusy(false) }}>إعادة إرسال رسالة التفعيل</button>}
      <button className="btn" disabled={busy}>{busy ? 'جارٍ التنفيذ...' : titles[mode]}</button>
      <div className="auth-links">
        {mode !== 'login' && <button type="button" onClick={() => setMode('login')}>لدي حساب</button>}
        {mode !== 'register' && <button type="button" onClick={() => setMode('register')}>حساب جديد</button>}
        {mode === 'login' && <button type="button" onClick={() => setMode('reset')}>نسيت كلمة المرور؟</button>}
      </div>
    </form></main>
  )
}
