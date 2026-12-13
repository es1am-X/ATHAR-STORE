import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import SupportWidget from './components/SupportWidget'
import Home from './pages/Home'
import Store from './pages/Store'
import Product from './pages/Product'
import Favorites from './pages/Favorites'
import Auth from './pages/Auth'
import Account from './pages/Account'
import Checkout from './pages/Checkout'
import Legal from './pages/Legal'
import AnnouncementBar from './components/AnnouncementBar'
import WhatsAppButton from './components/WhatsAppButton'
function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0) }, [pathname]); return null }
export default function App() {
  return (<>
    <ScrollTop /><AnnouncementBar /><Header />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/store" element={<Store />} />
      <Route path="/product/:slug" element={<Product />} />
      <Route path="/favs" element={<Favorites />} />
      <Route path="/login" element={<Auth />} />
      <Route path="/account" element={<Account />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/terms" element={<Legal kind="terms" />} />
      <Route path="/privacy" element={<Legal kind="privacy" />} />
      <Route path="/refund" element={<Legal kind="refund" />} />
      <Route path="*" element={<main className="wrap"><div className="empty" style={{ margin: '28px 0' }}>الصفحة غير موجودة.</div></main>} />
    </Routes>
    <Footer /><CartDrawer /><SupportWidget /><WhatsAppButton />
  </>)
}
