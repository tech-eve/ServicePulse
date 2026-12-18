import { createSign } from 'node:crypto';

const MAX_TEXT_LENGTH = 2000;
const GOOGLE_TTS_URL = 'https://texttospeech.googleapis.com/v1/text:synthesize';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const TOKEN_SCOPE = 'https://www.googleapis.com/auth/cloud-platform';
const VOICES = {
  'th-TH': new Set(['th-TH-Standard-A', 'th-TH-Neural2-C']),
  'en-US': new Set(['en-US-Standard-C', 'en-US-Standard-D'])
};

export const config = { maxDuration: 60 };

function base64url(value) {
  return Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getAccessToken(credentials) {
  const now = Math.floor(Date.now() / 1000);
  const jwtHeader = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const jwtClaims = base64url(JSON.stringify({ iss: credentials.client_email, scope: TOKEN_SCOPE, aud: GOOGLE_TOKEN_URL, iat: now, exp: now + 3600 }));
  const unsigned = `${jwtHeader}.${jwtClaims}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const assertion = `${unsigned}.${base64url(signer.sign(credentials.private_key))}`;
  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  const tokenPayload = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenPayload.access_token) {
    const detail = tokenPayload.error_description || tokenPayload.error || 'Google OAuth token exchange failed.';
    const error = new Error(String(detail).slice(0, 500));
    error.status = tokenResponse.status || 502;
    throw error;
  }
  return tokenPayload.access_token;
}

function sendGoogleError(res, status, message) {
  if (status === 429) return res.status(429).json({ error: 'Google Cloud TTS is busy or has reached a quota limit. Try again later or check your quota.' });
  if (status === 401 || status === 403) return res.status(502).json({ error: `Google Cloud authorization failed. Check that the Text-to-Speech API is enabled, billing is active, and the service account has Service Usage Consumer permission. (${message})` });
  return res.status(502).json({ error: `Google Cloud TTS request failed${status ? ` (${status})` : ''}: ${message}` });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const languageCode = typeof body.language_code === 'string' ? body.language_code : '';
  const voiceName = typeof body.voice_name === 'string' ? body.voice_name : '';
  const speed = Number(body.speed ?? 1);
  if (!text) return res.status(400).json({ error: 'Text is required.' });
  if (text.length > MAX_TEXT_LENGTH) return res.status(400).json({ error: `Text must be ${MAX_TEXT_LENGTH} characters or fewer.` });
  if (!VOICES[languageCode] || !VOICES[languageCode].has(voiceName)) return res.status(400).json({ error: 'Choose a supported language and voice.' });
  if (!Number.isFinite(speed) || speed < 0.75 || speed > 1.25) return res.status(400).json({ error: 'Speed must be between 0.75 and 1.25.' });

  const rawCredentials = process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  if (!rawCredentials) return res.status(503).json({ error: 'Google Cloud TTS is not configured. Set GOOGLE_TTS_SERVICE_ACCOUNT_JSON in the Vercel environment.' });

  let credentials;
  try {
    credentials = JSON.parse(rawCredentials);
    if (!credentials.client_email || !credentials.private_key) throw new Error('Missing client_email or private_key');
  } catch {
    return res.status(500).json({ error: 'GOOGLE_TTS_SERVICE_ACCOUNT_JSON is invalid. Paste the complete service-account JSON key file.' });
  }

  let aborter;
  let timeout;
  try {
    const accessToken = await getAccessToken(credentials);
    aborter = new AbortController();
    timeout = setTimeout(() => aborter.abort(), 50_000);
    const upstream = await fetch(GOOGLE_TTS_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode, name: voiceName },
        audioConfig: { audioEncoding: 'LINEAR16', speakingRate: speed }
      }),
      signal: aborter.signal
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return sendGoogleError(res, upstream.status, payload.error?.message || 'No additional details supplied.');
    if (typeof payload.audioContent !== 'string') return res.status(502).json({ error: 'Google Cloud TTS returned no audio content.' });
    const audio = Buffer.from(payload.audioContent, 'base64');
    if (audio.length < 12 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE') return res.status(502).json({ error: 'Google Cloud TTS returned invalid WAV audio.' });
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(audio.length));
    res.setHeader('Content-Disposition', 'inline; filename="voxa.wav"');
    return res.status(200).send(audio);
  } catch (error) {
    if (error.name === 'AbortError') return res.status(504).json({ error: 'Google Cloud TTS timed out. Try a shorter text.' });
    if (error.status) return sendGoogleError(res, error.status, error.message);
    console.error('Google Cloud TTS request failed:', error.message);
    return res.status(502).json({ error: 'Could not connect to Google Cloud TTS. Check the Vercel deployment network and credentials.' });
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
