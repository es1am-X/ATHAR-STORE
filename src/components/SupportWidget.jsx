import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, configured } from '../lib/supabase'
import { useAuth } from '../lib/auth'

const KEY = 'athar_support_ticket'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
const save = t => { try { t ? localStorage.setItem(KEY, JSON.stringify(t)) : localStorage.removeItem(KEY) } catch { /* التخزين غير متاح */ } }
const Svg = ({ d }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const CHAT = 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', X = 'M18 6L6 18M6 6l12 12', SEND = 'M22 2L11 13M22 2l-7 20-4-9-9-4z'

export default function SupportWidget() {
  const [open, setOpen] = useState(false)
  const [ticket, setTicket] = useState(load)
  const [thread, setThread] = useState({ status: 'open', messages: [] })
  const [f, setF] = useState({ name: '', contact: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const box = useRef(null)
  const { user, profile } = useAuth()
  useEffect(() => { if (user) setF(v => ({ ...v, name: v.name || (profile && profile.full_name) || '', contact: v.contact || user.email || '' })) }, [user, profile])

  const refresh = useCallback(async () => {
    if (!ticket || !supabase) return
    const { data, error } = await supabase.rpc('support_thread', { p_ticket: ticket.id, p_code: ticket.code })
    if (error) return
    if (!data) { save(null); setTicket(null); return }
    setThread(data)
  }, [ticket])

  useEffect(() => {
    if (!open || !ticket) return
    refresh()
    const t = setInterval(refresh, 8000)
    return () => clearInterval(t)
  }, [open, ticket, refresh])
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [thread, open])

  if (!configured) return null
  const closed = thread.status === 'closed'

  async function send(e) {
    e.preventDefault(); setErr('')
    const text = f.text.trim()
    if (!text) return
    setBusy(true)
    if (!ticket) {
      if (!f.name.trim() || f.contact.trim().length < 3) { setErr('اكتب اسمك ورقم هاتفك أو بريدك'); setBusy(false); return }
      const { data, error } = await supabase.rpc('support_create', { p_name: f.name, p_contact: f.contact, p_subject: '', p_body: text })
      if (error) setErr('تعذر الإرسال الآن، حاول بعد قليل')
      else { const t = { id: data.ticket_id, code: data.code }; save(t); setTicket(t); setF(v => ({ ...v, text: '' })) }
    } else {
      const { error } = await supabase.rpc('support_reply', { p_ticket: ticket.id, p_code: ticket.code, p_body: text })
      if (error) setErr('تعذر الإرسال، قد تكون المحادثة مغلقة')
      else { setF(v => ({ ...v, text: '' })); await refresh() }
    }
    setBusy(false)
  }
  const fresh = () => { save(null); setTicket(null); setThread({ status: 'open', messages: [] }) }

  return (<>
    <button className="sup-fab" onClick={() => setOpen(o => !o)} aria-label="الدعم الفني" aria-expanded={open}><Svg d={open ? X : CHAT} /></button>
    {open && <section className="sup-panel" role="dialog" aria-label="الدعم الفني">
      <header className="sup-head"><b>الدعم الفني</b><small>نرد عليك في أقرب وقت</small></header>
      <div className="sup-body" ref={box}>
        {!ticket && <p className="sup-hint">مرحباً بك في أثر ستور. اكتب استفسارك وسنرد عليك هنا.</p>}
        {thread.messages.map((m, i) => <div key={i} className={'sup-msg ' + (m.sender === 'customer' ? 'me' : 'them')}>{m.body}</div>)}
        {closed && <p className="sup-hint">أُغلقت هذه المحادثة. <button className="sup-link" onClick={fresh}>ابدأ محادثة جديدة</button></p>}
      </div>
      {!closed && <form className="sup-form" onSubmit={send}>
        {!ticket && <><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="اسمك" maxLength={80} />
          <input value={f.contact} onChange={e => setF({ ...f, contact: e.target.value })} placeholder="هاتفك أو بريدك" maxLength={120} /></>}
        {err && <div className="sup-err">{err}</div>}
        <div className="sup-row"><input value={f.text} onChange={e => setF({ ...f, text: e.target.value })} placeholder="اكتب رسالتك..." maxLength={2000} />
          <button className="btn" disabled={busy} aria-label="إرسال"><Svg d={SEND} /></button></div>
      </form>}
    </section>}
  </>)
}
