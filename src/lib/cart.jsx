import { createContext, useContext, useEffect, useState } from 'react'
const Ctx = createContext(null)
export const useCart = () => useContext(Ctx)
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => load('athar_cart', {}))
  const [favs, setFavs] = useState(() => load('athar_favs', []))
  const [open, setOpen] = useState(false)
  useEffect(() => { try { localStorage.setItem('athar_cart', JSON.stringify(cart)) } catch {} }, [cart])
  useEffect(() => { try { localStorage.setItem('athar_favs', JSON.stringify(favs)) } catch {} }, [favs])
  const add = id => { setCart(c => ({ ...c, [id]: (c[id] || 0) + 1 })); setOpen(true) }
  const change = (id, d) => setCart(c => { const n = (c[id] || 0) + d; const x = { ...c }; if (n <= 0) delete x[id]; else x[id] = n; return x })
  const clear = () => setCart({})
  const toggleFav = id => setFavs(f => (f.includes(id) ? f.filter(x => x !== id) : [...f, id]))
  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  return <Ctx.Provider value={{ cart, favs, open, setOpen, add, change, clear, toggleFav, count }}>{children}</Ctx.Provider>
}
