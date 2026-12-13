import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, configured } from './supabase'
const Ctx = createContext(null)
export const useCatalog = () => useContext(Ctx)

export function CatalogProvider({ children }) {
  const [s, setS] = useState({ products: [], categories: [], testimonials: [], faqs: [], contact: {}, announcement: null, legal: {}, loading: configured, error: configured ? null : 'config' })
  useEffect(() => {
    if (!configured) return
    ;(async () => {
      const [c, p, t, st, fq] = await Promise.all([
        supabase.from('categories').select('*').order('sort_order'),
        supabase.from('products').select('*').order('created_at', { ascending: false }),
        supabase.from('testimonials').select('*').order('sort_order'),
        supabase.from('site_settings').select('*').in('key', ['contact', 'announcement', 'legal']),
        supabase.from('faqs').select('*').order('sort_order'),
      ])
      const err = c.error || p.error
      ;[t, st, fq].forEach(r => r.error && console.warn('athar: optional data failed', r.error.message))
      if (err) return setS(v => ({ ...v, loading: false, error: err.message }))
      const pick = k => (st.data || []).find(r => r.key === k)?.value
      const cats = c.data || []
      const name = id => cats.find(x => x.id === id)?.name_ar
      const products = (p.data || []).map(x => ({
        id: x.id, slug: x.slug, name: x.name_ar, desc: x.short_desc || x.description, long: x.description,
        price: Number(x.price), old_price: x.old_price ? Number(x.old_price) : null,
        images: x.images || [], features: Array.isArray(x.features) ? x.features : [],
        available: x.stock_status !== 'out_of_stock', featured: x.is_featured, bestseller: x.is_bestseller,
        category: name(x.category_id), created: x.created_at,
      }))
      setS({ products, categories: cats.map(x => x.name_ar), testimonials: t.data || [], faqs: fq.data || [], contact: pick('contact') || {}, announcement: pick('announcement') || null, legal: pick('legal') || {}, loading: false, error: null })
    })()
  }, [])
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>
}
