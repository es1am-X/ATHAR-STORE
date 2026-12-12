import { createClient } from '@supabase/supabase-js'

// ينظّف القيم: يحذف المسافات وعلامات الاقتباس، ويقصّ الرابط إلى https://xxxx.supabase.co فقط (حتى لو لُصق معه /rest/v1 أو غيره)
const clean = v => String(v || '').trim().replace(/^["']+|["']+$/g, '')
let url = clean(import.meta.env.VITE_SUPABASE_URL)
try { url = new URL(url).origin } catch { /* يُترك كما هو */ }
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY)
export const configured = Boolean(url && key)
export const supabase = configured ? createClient(url, key) : null
