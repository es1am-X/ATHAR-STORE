import { useEffect, useRef } from 'react'

export const TURNSTILE_KEY = String(import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim()

// حماية Cloudflare Turnstile (مجانية). لا تظهر إلا إذا ضُبط VITE_TURNSTILE_SITE_KEY في Netlify.
export default function Turnstile({ onToken }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!TURNSTILE_KEY) return
    let id, dead = false
    const mount = () => {
      if (dead || !window.turnstile || !ref.current || id !== undefined) return
      id = window.turnstile.render(ref.current, { sitekey: TURNSTILE_KEY, callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => onToken('') })
    }
    if (window.turnstile) mount()
    else {
      let s = document.getElementById('cf-turnstile')
      if (!s) { s = document.createElement('script'); s.id = 'cf-turnstile'; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; document.head.appendChild(s) }
      s.addEventListener('load', mount)
    }
    return () => { dead = true; try { if (id !== undefined && window.turnstile) window.turnstile.remove(id) } catch { /* لا شيء */ } }
  }, [])
  if (!TURNSTILE_KEY) return null
  return <div ref={ref} style={{ minHeight: 65 }} />
}
