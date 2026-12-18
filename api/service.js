const ALLOWED = new Set(['public', 'login', 'logout', 'admin', 'submit', 'saveConfig', 'users', 'saveUser', 'deleteUser']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Accept-CH', 'Sec-CH-UA-Model');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const endpoint = process.env.GAS_WEB_APP_URL;
  if (!endpoint) return res.status(503).json({ error: 'Server is not configured: GAS_WEB_APP_URL is missing' });
  const { action, ...payload } = req.body || {};
  if (!ALLOWED.has(action)) return res.status(400).json({ error: 'Unsupported action' });
  if (JSON.stringify(req.body || {}).length > 12000) return res.status(413).json({ error: 'Request too large' });
  const forwardedFor = req.headers['x-forwarded-for'];
  const ipAddress = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)?.split(',')[0]?.trim()
    || req.headers['x-real-ip'] || '';
  const userAgent = String(req.headers['user-agent'] || '').replace(/[\u0000-\u001F\u007F]/g, ' ').slice(0, 500);
  const rawDeviceModel = req.headers['sec-ch-ua-model'] || payload.feedback?.deviceModel || '';
  const deviceModel = String(rawDeviceModel).replace(/^"(.*)"$/, '$1').replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 120);
  const upstreamPayload = action === 'submit'
    ? { ...payload, feedback: { ...(payload.feedback || {}), ipAddress, userAgent, deviceModel } }
    : payload;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...upstreamPayload }),
      redirect: 'follow',
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) return res.status(502).json({ error: `Apps Script returned HTTP ${response.status}` });
    const data = await response.json();
    if (data.error) return res.status(400).json({ error: data.error });
    return res.status(200).json(data);
  } catch (error) {
    console.error('Apps Script proxy error:', error?.message || error);
    return res.status(502).json({ error: 'Could not reach Google Apps Script. Verify the deployment URL and permissions.' });
  }
}
