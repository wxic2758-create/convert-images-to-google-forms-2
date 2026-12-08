const json = (value, status = 200, headers = {}) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const fail = (error, status) => json({ error }, status);
const method = allowed => json({ error: 'method_not_allowed' }, 405, { Allow: allowed });
const unavailable = () => fail('database_unavailable', 503);
const tooLarge = () => fail('message_too_large', 413);
const invalid = () => fail('invalid_message', 400);
const DAY = 86400000, BODY_LIMIT = 65536;

function source(request, env) {
  return (env.SHIPSITE_ENVIRONMENT === 'preview' && request.headers.get('x-shipsite-qa-visit')) || request.headers.get('CF-Connecting-IP') || 'local';
}
async function readContact(request) {
  if (Number(request.headers.get('content-length')) > BODY_LIMIT) return tooLarge();
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '') || !request.body) return invalid();
  const reader = request.body.getReader(), decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, text = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > BODY_LIMIT) { await reader.cancel(); return tooLarge(); }
      text += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(text + decoder.decode());
    if (!data || typeof data !== 'object' || Array.isArray(data)) return invalid();
    const { name = '', email, message, path = '/contact/' } = data;
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof message !== 'string' || !message.trim() || typeof name !== 'string' || name.length > 150 || typeof path !== 'string' || path.length > 500 || !/^\/(?!\/)[^?#\\\s]*$/.test(path)) return invalid();
    if ([...message.trim()].length > 4000) return tooLarge();
    return { path, payload: JSON.stringify({ name: name.trim(), email, message: message.trim() }) };
  } catch { return invalid(); } finally { reader.releaseLock(); }
}
async function bucket(salt, visitor) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + visitor));
  return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
}
async function store(db, visitor, data) {
  if (!db) return unavailable();
  const now = Date.now(), day = Math.floor(now / DAY);
  const id = 'msg_' + crypto.randomUUID().replaceAll('-', '').slice(-16);
  try {
    await db.prepare('INSERT OR IGNORE INTO contact_salts(day,salt) VALUES(?,?)').bind(day, crypto.randomUUID()).run();
    const { results: salts } = await db.prepare('SELECT day,salt FROM contact_salts WHERE day IN (?,?) ORDER BY day DESC').bind(day, day - 1).all();
    const current = await bucket(salts[0].salt, visitor);
    const previous = salts[1] ? await bucket(salts[1].salt, visitor) : current;
    // Check both salts so a window spanning midnight does not reset.
    const results = await db.batch([
      db.prepare('DELETE FROM contact_salts WHERE day < ?').bind(day - 1),
      db.prepare('DELETE FROM contact_submissions WHERE submitted <= ?').bind(now - DAY),
      db.prepare(`INSERT INTO contact_submissions(id,bucket,submitted) SELECT ?,?,?
        WHERE (SELECT count(*) FROM contact_submissions WHERE bucket IN (?,?) AND submitted > ?) < 3
          AND (SELECT count(*) FROM contact_submissions WHERE bucket IN (?,?) AND submitted > ?) < 10`)
        .bind(id, current, now, current, previous, now - 600000, current, previous, now - DAY),
      db.prepare('INSERT INTO shipsite_contact_messages(id,path,payload,created_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM contact_submissions WHERE id=?)')
        .bind(id, data.path, data.payload, new Date(now).toISOString(), id)
    ]);
    if (results.some(result => !result.success)) return unavailable();
    if (!results[2].meta.changes) return fail('rate_limited', 429);
    return results[3].meta.changes === 1 ? json({ ok: true }, 201) : unavailable();
  } catch { return unavailable(); }
}
export async function serveApi(request, env, path) {
  if (path === '/api/auth/config') {
    if (request.method !== 'GET') return method('GET');
    const { success } = await env.CONFIG_LIMIT.limit({ key: source(request, env) });
    if (!success) return fail('rate_limited', 429);
    const ready = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    return json({ connected: ready, client_id: ready ? env.GOOGLE_CLIENT_ID : null });
  }
  if (path !== '/api/_site/contact') return fail('not_found', 404);
  if (request.method !== 'POST') return method('POST');
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail('invalid_origin', 403);
  const data = await readContact(request);
  return data instanceof Response ? data : store(env.DB, source(request, env), data);
}
