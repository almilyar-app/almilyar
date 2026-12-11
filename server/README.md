# خدمة تعيين كلمة سر جديدة (للأدمن)

تخلي الأدمن يحط كلمة سر جديدة لأي مستخدم من لوحة الإدارة، بدون ما يعرف القديمة.
تشتغل مجاناً على Cloudflare Workers، والمشروع يبقى على خطة Firebase المجانية (Spark).

## التشغيل (مرة وحدة)

1. **مفتاح حساب الخدمة**: Firebase ← ⚙️ Project settings ← Service accounts ← Generate new private key. ينزل ملف JSON.
   هذا الملف يعطي صلاحية كاملة على المشروع: لا ترفعه على GitHub ولا تدزه لأحد.
2. **Cloudflare**: سوّ حساب مجاني بموقع dash.cloudflare.com ← Workers & Pages ← Create ← Worker ← Deploy.
3. اضغط **Edit code**، امسح الكود الموجود، والصق محتوى `reset-worker.js`، وبعدين Deploy.
4. من Settings ← Variables and Secrets ← Add، اختار النوع **Secret**، الاسم `SA_JSON`، والقيمة كل محتوى ملف JSON. احفظ.
5. انسخ رابط الـ Worker (مثل `https://xxxx.workers.dev`).

## الاستعمال

لوحة الإدارة ← المستخدمون ← اختار المستخدم ← **🔑 تعيين كلمة سر جديدة**.
أول مرة الصق رابط الـ Worker، واللوحة تحفظه بعدها.

## الحماية

- الخدمة تقبل الطلب بس من حساب عنده مستند بمجموعة `admins`.
- الطلبات مقبولة بس من `https://almilyar-app.github.io`.
