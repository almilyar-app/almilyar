// خدمة "تعيين كلمة سر جديدة" للأدمن — تشتغل على Cloudflare Workers (مجاناً)
// تتحقق إن الطلب جاي من حساب أدمن (مستند بمجموعة admins) وبعدين تغيّر كلمة سر المستخدم.
// يحتاج سر (Secret) باسم SA_JSON = محتوى ملف مفتاح حساب الخدمة من Firebase.

const PROJECT = 'almilyar-app';
const ORIGINS = ['https://almilyar-app.github.io'];

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Vary': 'Origin',
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return json({ error: 'method' }, 405);

    const idToken = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!idToken) return json({ error: 'no_token' }, 401);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
    const uid = body && body.uid, password = body && body.password;
    if (typeof uid !== 'string' || !/^[A-Za-z0-9]{10,128}$/.test(uid)) return json({ error: 'bad_uid' }, 400);
    if (typeof password !== 'string' || password.length < 6 || password.length > 64) return json({ error: 'weak_password' }, 400);

    // مَن صاحب الطلب؟ (Firestore يرفض التوكن إذا كان مزوّر أو منتهي)
    let caller;
    try { caller = JSON.parse(atob(idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).user_id; } catch { return json({ error: 'bad_token' }, 401); }
    if (!caller || !/^[A-Za-z0-9]{10,128}$/.test(caller)) return json({ error: 'bad_token' }, 401);

    // هل هو أدمن؟ القواعد تسمح للمستخدم يقرأ مستند admins الخاص بي فقط، وبتوكن صحيح
    const ad = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/admins/${caller}`, {
      headers: { Authorization: 'Bearer ' + idToken },
    });
    if (ad.status === 401) return json({ error: 'bad_token' }, 401);
    if (ad.status !== 200) return json({ error: 'not_admin' }, 403);

    let at;
    try { at = await saToken(env.SA_JSON); } catch (e) { return json({ error: 'server_key' }, 500); }

    const up = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
      body: JSON.stringify({ localId: uid, password }),
    });
    const r = await up.json().catch(() => ({}));
    if (!up.ok) return json({ error: (r.error && r.error.message) || 'update_failed' }, 400);
    return json({ ok: true });
  },
};

async function saToken(raw) {
  const sa = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64u(sig),
  });
  const d = await res.json();
  if (!d.access_token) throw new Error('sa_token');
  return d.access_token;
}

function b64u(u8) {
  let s = '';
  u8.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
