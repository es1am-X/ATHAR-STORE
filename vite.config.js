import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// يضع رابط الموقع الكامل في وسوم المعاينة (واتساب/فيسبوك/تيليجرام تحتاج رابطاً مطلقاً للصورة).
// Netlify يوفّر المتغير URL تلقائياً (ودومينك الخاص إن جعلته الأساسي)، ويمكن فرضه عبر VITE_SITE_URL.
const siteUrl = String(process.env.VITE_SITE_URL || process.env.URL || '').replace(/\/$/, '')
const ogUrl = { name: 'og-url', transformIndexHtml: html => html.split('__SITE_URL__').join(siteUrl) }

export default defineConfig({ plugins: [react(), ogUrl] })
