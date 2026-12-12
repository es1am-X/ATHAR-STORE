import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { CatalogProvider } from './lib/catalog'
import { CartProvider } from './lib/cart'
import { AuthProvider } from './lib/auth'
import ErrorBoundary from './components/ErrorBoundary'
import './styles/global.css'
createRoot(document.getElementById('root')).render(
  <BrowserRouter><ErrorBoundary><CatalogProvider><AuthProvider><CartProvider><App /></CartProvider></AuthProvider></CatalogProvider></ErrorBoundary></BrowserRouter>
)
