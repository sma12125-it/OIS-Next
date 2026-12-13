# OIS Next — Bilingual Localization (Persian / English) & AI Provider Settings Guide

This operational and developer guide explains how bilingual localization (`en` / `fa`), RTL layout behavior, server-side encrypted AI provider configuration, Ollama deployment networking, and key rotation work in OIS Next.

---

## 1. Switching Between English (LTR) and Persian (RTL)

### User Workflow
- Open **Settings → Language & Direction** (or use the quick language toggle in the desktop **Top Bar**).
- Select **English** or **فارسی**.
- The entire workspace updates immediately without reloading:
  - Desktop Top Bar, Application Dock, Empty Workspace, Mobile Launcher, and Window titles/controls.
  - **Chief AI**, **System Status**, and **Settings** (headings, labels, buttons, empty states, status badges, validation errors, and normalized backend errors).
  - Document attributes `<html lang="en|fa" dir="ltr|rtl">`, typography (`Vazirmatn` loaded for `html[lang="fa"]`), logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `border-e`, `text-start`), and mirrored directional icons (`rtl:-scale-x-100`).
  - Technical fields (API URLs, model identifiers, `DATABASE_URL` hints, endpoint paths, and API keys) remain `dir="ltr"` with monospace styling, and mixed-language message bodies use `dir="auto"`.

### Persistence & Default Behavior
- Preference is persisted in browser `localStorage` under `ois-next-locale` (`'en'` or `'fa'`).
- On startup, an inline pre-paint script in `apps/web/index.html` applies the saved `lang` and `dir` before React mounts to prevent LTR/RTL flash.
- If no preference is stored yet, OIS Next defaults to English (`'en'`).

---

## 2. Configuring AI Providers (Gemini, Ollama, ChatGPT / OpenAI, and Mock Mode)

Open **Settings → AI Providers** inside the OIS Next desktop workspace.

### Supported Providers
1. **Google Gemini (`gemini`)**
   - Default model: `gemini-2.5-flash` (suggestions: `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`).
   - Default Base URL (advanced/optional): `https://generativelanguage.googleapis.com/v1beta`.
   - Requires an API Key (stored encrypted in PostgreSQL or supplied via `AI_GEMINI_API_KEY` / `AI_API_KEY`).
2. **Ollama (`ollama`)**
   - Default model: `llama3.1` (suggestions: `llama3.1`, `qwen2.5:14b`, `mistral`).
   - Default Base URL: `http://localhost:11434/v1` (editable directly in Settings).
   - API Key is optional unless your Ollama gateway requires Bearer auth.
3. **ChatGPT / OpenAI (`openai`)**
   - Default model: `gpt-4.1-mini` (suggestions: `gpt-4.1-mini`, `gpt-4.1`, `gpt-4o`).
   - Default Base URL (advanced/optional): `https://api.openai.com/v1` (supports OpenAI-compatible endpoints).
   - Requires an API Key (stored encrypted in PostgreSQL or supplied via `AI_OPENAI_API_KEY` / `AI_API_KEY`).
4. **Mock Mode (`mock`)**
   - Explicitly labeled **Mock Mode (Development & Testing)**.
   - Produces deterministic local responses with zero external API calls.

### Dynamic Runtime Switching & No Silent Fallback
- Selecting an **Active Chief AI Provider** persists the selection in PostgreSQL (`SystemSetting` key `ai.active_provider`) and takes effect **immediately** on subsequent `/api/v1/chief-ai/status` checks and chat turns without restarting the server.
- Existing Chief AI conversations remain intact when switching providers.
- If a live provider (`gemini`, `openai`, or `ollama`) is active but disabled or missing credentials, Chief AI returns an explicit configuration error (`configuration_error`) and surfaces a guidance notice pointing to **Settings → AI Providers**—it **never** silently falls back to `mock` mode.

---

## 3. Ollama Networking in Cloud, On-Premises, and Hybrid Deployments

Ollama requests are executed by the **backend (`@ois/api`)**, never directly from the user's browser:
- **Local single-host development:** `http://localhost:11434/v1` connects from the Node API process to the Ollama daemon running on the same machine.
- **Docker Compose / multi-container:** Use the service hostname on the shared Docker network (for example, `http://ollama:11434/v1` or `http://host.docker.internal:11434/v1` depending on host setup).
- **Cloud / remote backend + private Ollama:** Expose Ollama on a private VPN/VPC/tunnel endpoint reachable from the backend server and set that URL in Settings (or `AI_OLLAMA_BASE_URL`).

---

## 4. Required Environment Variables & Encryption Key Management

| Variable | Required For | Format / Notes |
|---|---|---|
| `DATABASE_URL` | Persistence of Chief AI conversations & encrypted provider settings | PostgreSQL connection string |
| `OIS_ENCRYPTION_KEY` | Saving encrypted provider API keys in Settings | 32-byte key encoded as **64 hex characters** (or `hex:...`) or **44-character base64** (or `base64:...`) |
| `OIS_ENCRYPTION_KEY_ID` | Key versioning for rotation | Identifier (1–32 chars `[a-zA-Z0-9_-]`), default `k1` |
| `OIS_ENCRYPTION_PREVIOUS_KEYS` | Key rotation | Comma-separated `id=key` entries (e.g., `k1=<old_hex_key>`) |

Generate a fresh 32-byte encryption key locally:
```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### Security Invariants
- Provider API keys saved via Settings are encrypted server-side using **AES-256-GCM** (`ois-enc:v1:<keyId>:<iv>:<authTag>:<ciphertext>`) bound with per-provider Additional Authenticated Data (`ois-next:ai-provider:<provider>`).
- If `OIS_ENCRYPTION_KEY` is missing or invalid, the backend **refuses** to save API keys (`503 encryption_key_missing` / `encryption_key_invalid`) instead of storing plaintext.
- API responses (`GET /api/v1/settings/ai-providers`, `PUT /api/v1/settings/ai-providers/:provider`) return only non-secret metadata (`hasStoredApiKey`, `hasEnvApiKey`, `credentialSource`, model, Base URL, last test status/timestamp).
- Error messages and logs pass through `redactSecrets()` to strip Bearer tokens, OpenAI `sk-...`, Gemini `AIza...`, database URLs, and transient key values.

### Key Rotation Procedure
1. Add the previous key under `OIS_ENCRYPTION_PREVIOUS_KEYS`, set the new 32-byte `OIS_ENCRYPTION_KEY`, and increment `OIS_ENCRYPTION_KEY_ID` (for example, `k2`):
   ```env
   OIS_ENCRYPTION_KEY=<new-64-hex-key>
   OIS_ENCRYPTION_KEY_ID=k2
   OIS_ENCRYPTION_PREVIOUS_KEYS=k1=<old-64-hex-key>
   ```
2. Restart the backend so the new environment variables are loaded.
3. Click **Rotate Encrypted Keys** in **Settings → AI Providers** (or send `POST /api/v1/settings/ai-providers/rotate-keys`).
4. Once `rotatedCount` completes cleanly, remove the retired key from `OIS_ENCRYPTION_PREVIOUS_KEYS`.

---

## 5. Testing Provider Connectivity & Troubleshooting

Use **Test Connection** on any provider panel (`POST /api/v1/settings/ai-providers/:provider/test`). You can test unsaved form inputs (API Key, Model, Base URL) before clicking **Save Configuration**, or test already-saved credentials with empty password input.

Common error codes surfaced in localized UI messages:
- `encryption_key_missing` / `encryption_key_invalid`: Set a valid 32-byte `OIS_ENCRYPTION_KEY` on the server before saving API keys.
- `encryption_key_mismatch` / `decryption_failed`: Stored key cannot be decrypted with current `OIS_ENCRYPTION_KEY` / `OIS_ENCRYPTION_PREVIOUS_KEYS`; supply the old key for rotation or re-save the API key.
- `authentication_error`: Provider rejected the API key (`401`/`403`).
- `provider_unavailable`: Backend could not connect to the Base URL (verify host/port/network access, especially for Ollama).
- `timeout`: Request exceeded bounded connection timeout.
- `configuration_error`: Selected active provider is disabled or missing required credentials.
