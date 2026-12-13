# ATHAR STORE – المرحلة 2/3
1. شغّل athar-schema.sql في Supabase > SQL Editor
2. انسخ .env.example إلى .env وحط URL و anon key
3. npm install
4. npm run dev
النشر: Netlify (Build: npm run build، Publish: dist) + أضف المتغيرين في Site settings > Environment variables

## الدومين الخاص ومعاينة الرابط
- **معاينة الرابط** (صورة + عنوان عند مشاركة الموقع في واتساب/تيليجرام/فيسبوك): جاهزة عبر وسوم Open Graph وصورة `public/og-image.png`. تستعمل رابط Netlify الأساسي تلقائياً، وبعد ربط الدومين تأكد أنه الدومين الأساسي أو أضف متغير `VITE_SITE_URL` (مثل https://athar.com) وأعد النشر. المنصات تحتفظ بالمعاينة القديمة؛ جدّدها من أداة Facebook Sharing Debugger.
- **الدومين:** Netlify ← Domain management ← Add a domain ← اكتب دومينك. ثم أضف عند مسجّل الدومين السجلات التي تعرضها Netlify (أو غيّر Nameservers إلى Netlify DNS). يُفعَّل HTTPS تلقائياً خلال دقائق.
- **بعد الربط حدّث:** Supabase ← Authentication ← URL Configuration (Site URL = دومينك الجديد + أضفه في Redirect URLs)، وCloudflare Turnstile (أضف الدومين)، وصفحة «الموقع» في البرنامج (رابط الموقع).
