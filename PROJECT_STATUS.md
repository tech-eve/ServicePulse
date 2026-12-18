# Voxa — Project status

## Current implementation

- Responsive Thai/English interface with a separate speech-language selector
- Google Cloud voices: Thai Standard-A and Neural2-C; English US Standard-C and Standard-D
- Text entry, sample text, speaking-speed control, cancel/wait status, audio playback and WAV download
- Vercel serverless API obtains a short-lived Google OAuth token from a service-account JSON held in server-only environment variables
- Google `text:synthesize` response is decoded from base64 LINEAR16 and checked as RIFF/WAVE before returning audio
- Input validation and mocked API tests; no GPU or model hosting required

## Required before live speech generation

1. Enable Cloud Text-to-Speech API and billing in a Google Cloud project.
2. Create a service-account JSON key for the app and keep it private.
3. Set `GOOGLE_TTS_SERVICE_ACCOUNT_JSON` in Vercel Environment Variables and redeploy.

Google Cloud may charge by usage; check current rates/quotas and consider access/rate limiting before sharing the public URL. See `README.md` and `DEPLOYMENT_CHECKLIST.md`.

## Verification

Run with Node.js 18+:

```bash
node --check api/generate.js
node --check script.js
node --test api/generate.test.js
```

Tests mock Google OAuth and synthesis; successful tests do not verify a real Google Cloud project or credentials. No deployment or live audio generation has been performed because no Google project/key has been configured.
