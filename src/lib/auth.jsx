import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase, configured } from './supabase'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx) || {}

export const arErr = e => {
  const m = (e && e.message) || ''
  if (/invalid login/i.test(m)) return 'البريد أو كلمة المرور غير صحيحة'
  if (m === 'blocked') return 'تم تعطيل هذا الحساب، تواصل مع الدعم'
  if (/already registered/i.test(m)) return 'هذا البريد مسجل مسبقاً، سجّل الدخول'
  if (/not confirmed/i.test(m)) return 'فعّل بريدك أولاً من الرسالة التي وصلتك'
  if (/password/i.test(m)) return 'كلمة المرور ضعيفة (8 أحرف على الأقل)'
  if (/captcha/i.test(m)) return 'فشل التحقق الأمني (Captcha)، أعد المحاولة'
  if (/rate|too many/i.test(m)) return 'محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة'
  return 'تعذر إكمال العملية، حاول مرة أخرى'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [ready, setReady] = useState(!configured)

  const loadProfile = useCallback(async uid => {
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle()
    setProfile(data || null)
    return data
  }, [])

  useEffect(() => {
    if (!configured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session) loadProfile(data.session.user.id)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      if (s) setTimeout(() => loadProfile(s.user.id), 0); else setProfile(null)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  const signIn = async (email, password, captchaToken) => {
    const r = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: captchaToken ? { captchaToken } : undefined })
    if (r.error) return r
    const p = await loadProfile(r.data.user.id)
    if (p && p.blocked) { await supabase.auth.signOut(); return { error: { message: 'blocked' } } }
    return r
  }
  const signUp = async (email, password, fullName, phone, captchaToken) => {
    const r = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim(), phone: (phone || '').trim() }, ...(captchaToken ? { captchaToken } : {}) } })
    if (!r.error && r.data.session && phone) await supabase.from('profiles').update({ phone: phone.trim() }).eq('id', r.data.user.id)
    return r
  }
  const signOut = () => supabase.auth.signOut()
  const resend = email => supabase.auth.resend({ type: 'signup', email: email.trim() })
  const resetPassword = (email, captchaToken) => supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/account', ...(captchaToken ? { captchaToken } : {}) })
  const refreshProfile = () => (session ? loadProfile(session.user.id) : null)
  const updateProfile = async patch => {
    const r = await supabase.from('profiles').update(patch).eq('id', session.user.id)
    if (!r.error) await loadProfile(session.user.id)
    return r
  }
  const user = session ? session.user : null
  return <Ctx.Provider value={{ user, profile, ready, signIn, signUp, signOut, resend, resetPassword, updateProfile, refreshProfile }}>{children}</Ctx.Provider>
}
