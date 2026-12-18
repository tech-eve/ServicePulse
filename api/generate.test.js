import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import handler from './generate.js';

function mockRes() {
  return { code: 0, headers: {}, payload: null, status(n) { this.code = n; return this; }, json(v) { this.payload = v; return this; }, send(v) { this.payload = v; return this; }, setHeader(k, v) { this.headers[k] = v; }, end() {} };
}
function makeCredentials() {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  return JSON.stringify({ client_email: 'voxa-test@example.iam.gserviceaccount.com', private_key: privateKey, token_uri: 'https://oauth2.googleapis.com/token' });
}
function makeWav() { const wav = Buffer.alloc(16); wav.write('RIFF', 0); wav.write('WAVE', 8); return wav; }

const validBody = { text: 'สวัสดี', language_code: 'th-TH', voice_name: 'th-TH-Neural2-C', speed: 1.1 };

test('rejects requests without text', async () => {
  const res = mockRes();
  await handler({ method: 'POST', body: {} }, res);
  assert.equal(res.code, 400);
  assert.match(res.payload.error, /Text is required/);
});

test('rejects unsupported voice and speed before making network requests', async () => {
  const res = mockRes();
  await handler({ method: 'POST', body: { ...validBody, voice_name: 'untrusted-voice' } }, res);
  assert.equal(res.code, 400);
  assert.match(res.payload.error, /supported language and voice/);
  const speedRes = mockRes();
  await handler({ method: 'POST', body: { ...validBody, speed: 2 } }, speedRes);
  assert.equal(speedRes.code, 400);
});

test('reports missing service-account configuration', async () => {
  const previous = process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  try {
    const res = mockRes();
    await handler({ method: 'POST', body: validBody }, res);
    assert.equal(res.code, 503);
    assert.match(res.payload.error, /GOOGLE_TTS_SERVICE_ACCOUNT_JSON/);
  } finally {
    if (previous) process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = previous;
  }
});

test('exchanges a signed service-account assertion and returns Google LINEAR16 WAV', async () => {
  const oldCredentials = process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = makeCredentials();
  const previousFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url) === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ access_token: 'test-access-token', expires_in: 3600 }), { status: 200, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ audioContent: makeWav().toString('base64') }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const res = mockRes();
    await handler({ method: 'POST', body: validBody }, res);
    assert.equal(res.code, 200);
    assert.equal(res.headers['Content-Type'], 'audio/wav');
    assert.equal(res.payload.toString('ascii', 0, 4), 'RIFF');
    assert.equal(calls.length, 2);
    const assertion = new URLSearchParams(calls[0].options.body).get('assertion');
    assert.ok(assertion);
    const claims = JSON.parse(Buffer.from(assertion.split('.')[1], 'base64url').toString());
    assert.equal(claims.iss, 'voxa-test@example.iam.gserviceaccount.com');
    assert.equal(claims.scope, 'https://www.googleapis.com/auth/cloud-platform');
    assert.equal(calls[1].options.headers.Authorization, 'Bearer test-access-token');
    const request = JSON.parse(calls[1].options.body);
    assert.equal(request.input.text, 'สวัสดี');
    assert.equal(request.voice.name, 'th-TH-Neural2-C');
    assert.equal(request.audioConfig.speakingRate, 1.1);
  } finally {
    globalThis.fetch = previousFetch;
    if (oldCredentials) process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = oldCredentials; else delete process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  }
});

test('reports Google permission/API errors as actionable failures', async () => {
  const oldCredentials = process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = makeCredentials();
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url) => String(url) === 'https://oauth2.googleapis.com/token'
    ? new Response(JSON.stringify({ access_token: 'test-access-token' }), { status: 200 })
    : new Response(JSON.stringify({ error: { message: 'API has not been enabled' } }), { status: 403 });
  try {
    const res = mockRes();
    await handler({ method: 'POST', body: validBody }, res);
    assert.equal(res.code, 502);
    assert.match(res.payload.error, /API is enabled/);
  } finally {
    globalThis.fetch = previousFetch;
    if (oldCredentials) process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = oldCredentials; else delete process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  }
});

test('rejects invalid audio returned by Google', async () => {
  const oldCredentials = process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = makeCredentials();
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async (url) => String(url) === 'https://oauth2.googleapis.com/token'
    ? new Response(JSON.stringify({ access_token: 'test-access-token' }), { status: 200 })
    : new Response(JSON.stringify({ audioContent: Buffer.from('not wav data').toString('base64') }), { status: 200 });
  try {
    const res = mockRes();
    await handler({ method: 'POST', body: validBody }, res);
    assert.equal(res.code, 502);
    assert.match(res.payload.error, /invalid WAV/i);
  } finally {
    globalThis.fetch = previousFetch;
    if (oldCredentials) process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON = oldCredentials; else delete process.env.GOOGLE_TTS_SERVICE_ACCOUNT_JSON;
  }
});
