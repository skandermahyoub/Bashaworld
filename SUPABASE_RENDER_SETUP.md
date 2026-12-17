# دليل تشغيل عالم الباشا على Supabase + GitHub + Render (Static Site)

## الخطوة 1: إعداد قاعدة البيانات في Supabase (مرة واحدة فقط)
1. أنشئ مشروعاً جديداً مجانياً في [supabase.com](https://supabase.com).
2. من القائمة الجانبية افتح **SQL Editor** ← **New Query**.
3. انسخ محتوى الملف `supabase/schema.sql` بالكامل والصقه ثم اضغط **Run**.
4. من **Authentication** ← **Providers**:
   - تأكد أن **Email** مفعّل (لتسجيل الدخول بالبريد وكلمة المرور فوراً).
   - (اختياري) إذا أردت تسجيل الدخول بزر Google أيضاً، فعّل **Google** وأضف بيانات OAuth.
5. من **Project Settings** ← **API** انسخ:
   - `Project URL` → قيمة `VITE_SUPABASE_URL`
   - `anon public` key → قيمة `VITE_SUPABASE_ANON_KEY`

> ملاحظة للمالك: عند التسجيل لأول مرة بالبريد `skandermahyoub@gmail.com` يمنحك النظام صلاحية **Owner** تلقائياً بموجب قاعدة البيانات وتظهر لك لوحة التحكم كاملة.
> ملاحظة التخزين: يقوم `supabase/schema.sql` أيضاً بإنشاء حاوية `albasha-media` العامة لصور المنتجات وحاوية `albasha-receipts` الخاصة لإيصالات الحوالات (تُفتح بروابط موقعة مؤقتة للموظفين المخولين فقط).

---

## الخطوة 2: الرفع إلى GitHub
ارفع مجلد المشروع كاملاً إلى مستودع GitHub خاص أو عام (تأكد من وجود مجلد `public/assets/images/` وملف `render.yaml` و `supabase/schema.sql`).

---

## الخطوة 3: الاستضافة المجانية على Render (Static Site)
1. في [dashboard.render.com](https://dashboard.render.com) اختر **New +** ← **Static Site** (أو **Blueprint** ليقرأ `render.yaml` تلقائياً).
2. اختر مستودع المشروع من GitHub.
3. تأكد من الإعدادات:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
4. في **Environment Variables** أضف المتغيرين:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. في **Redirects/Rewrites** أضف قاعدة:
   - **Source:** `/*`
   - **Destination:** `/index.html`
   - **Action:** `Rewrite`
6. في Supabase تحت **Authentication** ← **URL Configuration** أضف رابط موقعك على Render في **Site URL** و **Redirect URLs** (مثل `https://your-site.onrender.com/**`).
