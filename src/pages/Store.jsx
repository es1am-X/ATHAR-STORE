import { useSearchParams } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { Grid } from '../components/ProductCard'
export default function Store() {
  const { products, categories, loading } = useCatalog()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || '', cat = sp.get('cat') || '', max = sp.get('max') || '', sort = sp.get('sort') || 'new'
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) }
  let list = products.filter(p => (!cat || p.category === cat) && (!max || p.price <= +max) && (!q || (p.name + ' ' + (p.desc || '')).toLowerCase().includes(q.toLowerCase())))
  if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price)
  if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price)
  return (
    <main className="wrap"><section><h2>المتجر</h2>
      <div className="filters">
        <select value={cat} onChange={e => set('cat', e.target.value)}><option value="">كل التصنيفات</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
        <input type="number" min="0" placeholder="أقصى سعر" value={max} onChange={e => set('max', e.target.value)} />
        <select value={sort} onChange={e => set('sort', e.target.value)}><option value="new">الأحدث</option><option value="low">الأرخص</option><option value="high">الأغلى</option></select>
      </div>
      <Grid list={list} empty={loading ? 'جارٍ التحميل...' : products.length ? 'لا نتائج مطابقة.' : 'لم تتم إضافة منتجات بعد.'} />
    </section></main>
  )
}
