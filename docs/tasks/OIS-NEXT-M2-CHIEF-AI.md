# OIS Next — M2: Core Chief AI Platform End-to-End Implementation

| Field | Value |
|---|---|
| Milestone | M2 — Chief AI Platform |
| Scope | Core Chief AI Platform End-to-End (Contracts, Persistence, Adapters, API/SSE, Desktop App) |
| Status | Implemented — Automated Verification Passed; Pending Live DB/Browser Verification & Acceptance Review (2026-12-13) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Approved OIS Next Architecture (`docs/architecture/OIS-NEXT-ARCHITECTURE.md`) & M2-001 AI Gateway (`docs/tasks/OIS-NEXT-M2-001.md`) |
| Primary Areas | `packages/contracts/`, `apps/api/prisma/`, `apps/api/src/ai-gateway/`, `apps/api/src/chief-ai/`, `apps/api/src/routes/chief-ai.ts`, `apps/web/src/` |

---

## 1. Objective & Architectural Boundaries

Move OIS Next from the M2-001 AI Gateway foundation to a functional, persisted, streaming Chief AI Platform integrated inside the Web Desktop Environment while strictly preserving:

- The Modular Monolith stack (React 19 + Vite + Tailwind v4 + Zustand + Zod + Lucide; Express + Node 22 + TypeScript + PostgreSQL + Prisma).
- Strict vendor independence across `@ois/contracts`, `apps/api/src/chief-ai`, and `apps/web` — no direct vendor SDK dependencies or leaked provider shapes.
- Clear distinction between deterministic `mock` AI mode and live external AI provider execution.
- Honest PostgreSQL failure reporting (`503 database_unavailable`) whenever `DATABASE_URL` is unconfigured or PostgreSQL is unreachable, with zero fake in-memory persistence fallbacks in runtime paths.
- Zero M3+ domain expansion (no Discovery, Consultation, Blueprint, Organization Generation, agent loops, or billing/RBAC).

---

## 2. Implemented Architecture & Components

### 2.1 Shared Contracts (`@ois/contracts`)

- Added `packages/contracts/src/chief-ai.ts` and exported from `packages/contracts/src/index.ts`.
- Zod-validated schemas and inferred TypeScript types covering:
  - Runtime status (`ChiefAiStatusResponseSchema` — distinct `ai.mode: 'mock' | 'live'`, `ai.provider`, `ai.configured`, `persistence.status: 'ready' | 'unconfigured' | 'unavailable'`).
  - Persisted conversations and messages (`ChiefAiConversationSummarySchema`, `ChiefAiConversationDetailSchema`, `ChiefAiMessageSchema` with `role: 'user' | 'assistant'` and `status: 'streaming' | 'completed' | 'interrupted' | 'failed'`).
  - CRUD & messaging requests/responses (`CreateChiefAiConversationRequestSchema`, `RenameChiefAiConversationRequestSchema`, `SendChiefAiMessageRequestSchema`, etc.).
  - Typed SSE stream union (`ChiefAiSseEventSchema`: `session`, `delta`, `completed`, `error`).
  - Structured API error response (`ChiefAiApiErrorResponseSchema`).
- Added `packages/contracts/package.json` test script and `packages/contracts/src/contracts.test.ts`.

### 2.2 PostgreSQL / Prisma Persistence (`apps/api/prisma/`)

- Extended `apps/api/prisma/schema.prisma` with:
  - Enums `ChiefAiMessageRole` (`user`, `assistant`) and `ChiefAiMessageStatus` (`streaming`, `completed`, `interrupted`, `failed`).
  - Model `ChiefAiConversation` (`id`, `title`, `contextJson`, `createdAt`, `updatedAt`, indexed by `updatedAt DESC`).
  - Model `ChiefAiMessage` (`id`, `conversationId` cascade FK, `sequence`, `role`, `content`, `status`, `provider`, `model`, `errorCode`, `errorMessage`, `metadataJson`, `createdAt`, `updatedAt`, unique `(conversationId, sequence)` constraint + composite index).
- Added SQL migration `apps/api/prisma/migrations/20261213000500_add_chief_ai_conversations/migration.sql`.
- Added idempotent runtime schema readiness check and migration bootstrap (`apps/api/src/db/ensureChiefAiSchema.ts`, invoked non-blockingly on server boot in `server.ts` / `apps/api/src/server.ts` and lazily before repository operations in `apps/api/src/chief-ai/service.ts`) plus `P2021`/`P2022` `503 database_schema_missing` fallback mapping in `apps/api/src/chief-ai/repository.ts`.
- Validated schema with `prisma validate` and regenerated Prisma Client via `npm run db:generate`.

### 2.3 Real AI Provider Adapters & Gateway Registry (`apps/api/src/ai-gateway/`)

- Added zero-dependency `fetch`-based adapters reusing existing `@ois/config` environment settings (`AI_PROVIDER`, `AI_DEFAULT_MODEL`, `AI_TIMEOUT_MS`, `AI_API_KEY`, `AI_BASE_URL`, `AI_OPENAI_API_KEY`, `AI_OPENAI_BASE_URL`, `AI_GEMINI_API_KEY`, `AI_OLLAMA_BASE_URL`):
  - `apps/api/src/ai-gateway/adapters/openai-compatible.ts`: Supports `openai`, `ollama`, and compatible chat completions REST + SSE endpoints, with normalized gateway errors and injectable `fetchImpl` for deterministic testing.
  - `apps/api/src/ai-gateway/adapters/gemini.ts`: Supports Gemini `generateContent` and `streamGenerateContent?alt=sse` via `x-goog-api-key` header and separated `systemInstruction`.
- Updated `apps/api/src/ai-gateway/registry.ts` and `apps/api/src/ai-gateway/index.ts` to provide `createBuiltInAiProviderRegistry()` (`mock`, `openai`, `ollama`, `gemini`) while preserving `createDefaultAiProviderRegistry()` (`['mock']`) so all M2-001 unit tests remain intact.
- Added `apps/api/src/ai-gateway/adapters.test.ts`.

### 2.4 Chief AI Service Layer & Express REST/SSE API (`apps/api/src/chief-ai/`, `apps/api/src/routes/chief-ai.ts`)

- `apps/api/src/chief-ai/prompts.ts`: Server-owned Chief AI system prompt, bounded context assembly (`MAX_CONTEXT_MESSAGES = 16`, `MAX_CONTEXT_CHARS = 16_000`), and deterministic fallback title derivation.
- `apps/api/src/chief-ai/repository.ts`: `ConversationRepository` interface and `createPrismaConversationRepository` using Prisma `$transaction` for atomic message sequence numbers and safe Prisma connectivity/schema classification.
- `apps/api/src/chief-ai/service.ts`: `createChiefAiService` managing status inspection, CRUD, per-conversation active-stream lock (`409 stream_in_progress`), pre-flight persistence of the user turn and placeholder streaming assistant turn, SSE streaming updates, mid-stream client disconnect / abort -> `interrupted` persistence, failed turn persistence (`failed`), retry (`streamRetry`) reusing the last user message without duplication, and explicit `503` errors when PostgreSQL is unset/unreachable or schema tables are missing.
- `apps/api/src/routes/chief-ai.ts` & `apps/api/src/app.ts` (mounted at `/api/v1/chief-ai`):
  - `GET /api/v1/chief-ai/status`
  - `GET /api/v1/chief-ai/conversations`
  - `POST /api/v1/chief-ai/conversations`
  - `GET /api/v1/chief-ai/conversations/:conversationId`
  - `GET /api/v1/chief-ai/conversations/:conversationId/messages`
  - `PATCH /api/v1/chief-ai/conversations/:conversationId`
  - `DELETE /api/v1/chief-ai/conversations/:conversationId`
  - `POST /api/v1/chief-ai/conversations/:conversationId/messages`
  - `POST /api/v1/chief-ai/conversations/:conversationId/messages/stream` (SSE)
  - `POST /api/v1/chief-ai/conversations/:conversationId/retry/stream` (SSE)
- Updated `apps/api/src/app.ts` CORS methods (`GET,POST,PATCH,DELETE,OPTIONS`) and malformed JSON body handling (`400 invalid_json`).
- Added `apps/api/src/chief-ai/chief-ai.test.ts`.

### 2.5 Frontend Chief AI Desktop Application (`apps/web/src/`)

- `apps/web/src/lib/chiefAiClient.ts`: Typed REST + incremental SSE parser (`createSseEventParser`) validating responses against `@ois/contracts`.
- `apps/web/src/apps/chief-ai/ChiefAiApp.tsx`: Integrated split-panel Chief AI workspace inside the existing Window Manager and Desktop Shell:
  - Uses existing OIS semantic design tokens, `StatusIndicator`, and Lucide icons without unapproved color literals or decorative pills.
  - Shows explicit AI runtime mode (`Mock AI` vs active `Live` provider) and PostgreSQL persistence state, rendering an honest unconfigured-database notice instead of fake local threads when PostgreSQL is unavailable.
  - Supports New Conversation, persisted conversation list switching, inline rename, two-step inline delete confirmation (no `window.confirm`/`window.alert`), starter prompts for empty threads, Enter-to-send / Shift+Enter multiline composer, real-time SSE streaming with Stop generation (`AbortController`), Retry Response on failed or interrupted assistant turns, responsive collapsible conversation sidebar for narrow/mobile windows, and `dir="auto"` / logical RTL-safe layout.
- Registered `'chief-ai'` in `apps/web/src/desktop/types.ts`, `apps/web/src/desktop/appMetadata.ts`, and `apps/web/src/desktop/registry.ts` (`DESKTOP_APP_ORDER = ['chief-ai', 'system-status', 'settings']`). Kept initial desktop boot window as `'system-status'` to preserve existing M1 desktop regression tests.
- Added `apps/web/src/apps/chief-ai/chiefAi.test.ts`.

### 2.6 Complete Bilingual Localization (English / Persian) & RTL (`apps/web/src/i18n/`)

- Added centralized typed translation system (`apps/web/src/i18n/types.ts`, `en.ts`, `fa.ts`, `locale.ts`, `translate.ts`, `index.ts`) with full key and placeholder parity across English (`en`, LTR) and Persian (`fa`, RTL).
- Added locale persistence (`ois-next-locale` in `localStorage`, defaulting to `'en'`), pre-paint initialization script in `apps/web/index.html`, `Vazirmatn` webfont styling for `html[lang="fa"]` in `apps/web/src/index.css`, and `LocaleOverrideProvider` for SSR/test rendering.
- Localized the entire Web Desktop Environment: `DesktopShell`, `DesktopTopBar` (including quick `EN / فارسی` toggle), `DesktopDock`, `DesktopShortcuts` (mobile launcher), `ApplicationWindowSurface`, `SystemStatusApp`, `ChiefAiApp`, `SettingsApp`, `ThemeSwitch` (`packages/ui`), and normalized backend API error codes (`translateApiErrorMessage`), using logical CSS utilities and mirrored directional icons (`rtl:-scale-x-100`).

### 2.7 Secure AI Provider Settings & Dynamic Runtime Switching

- **Contracts & Config:** Added `packages/contracts/src/ai-settings.ts` and `OIS_ENCRYPTION_KEY` / `OIS_ENCRYPTION_KEY_ID` / `OIS_ENCRYPTION_PREVIOUS_KEYS` in `packages/config/src/env.ts` & `.env.example`.
- **Database Schema:** Added `AiProviderSetting` and `SystemSetting` models in `apps/api/prisma/schema.prisma`, migration `20261213010000_add_ai_provider_settings`, and updated `ensureChiefAiSchema.ts`.
- **Server-Side Encryption & Settings API:** Added `apps/api/src/security/secretBox.ts` (AES-256-GCM authenticated encryption with per-provider AAD, key rotation, strict missing/invalid key rejection without plaintext downgrade, and `redactSecrets()`), `apps/api/src/ai-settings/repository.ts`, `apps/api/src/ai-settings/service.ts`, and `apps/api/src/routes/ai-settings.ts` (`/api/v1/settings/ai-providers/*`).
- **Dynamic Chief AI Resolution:** Updated `apps/api/src/chief-ai/service.ts` and `apps/api/src/app.ts` to resolve the active provider and decrypted credentials dynamically per request without restarting the server and without silent fallback to `mock`.
- **Settings UI:** Extended `apps/web/src/apps/settings/SettingsApp.tsx` and added `apps/web/src/lib/aiSettingsClient.ts` for **Language & Direction**, **Color Theme**, **General & Environment**, and **AI Providers** (Gemini, Ollama with backend-host network notice, ChatGPT / OpenAI, and Mock dev/test mode).
- See operational guide: `docs/guides/LOCALIZATION-AND-AI-PROVIDERS.md`.

### 2.8 Gemini Live Model Discovery, Selection & Connection Reliability

- **Root Causes Fixed (`apps/api/src/ai-gateway/adapters/gemini.ts` & `errors.ts`):**
  - Fixed `models/...` URL double-prefix bug (`buildGeminiModelPath`) so exact Google resource identifiers (`models/gemini-2.5-flash`) target `/v1beta/models/gemini-2.5-flash:generateContent` and `:streamGenerateContent?alt=sse` cleanly without `models%2F...` encoding corruption.
  - Added `/v1beta` default base URL normalization (`normalizeGeminiBaseUrl`), including stripping accidental `/v1beta/models` or `/v1/models` suffixes.
  - Upgraded Gemini HTTP/RPC error classification (`api_key_missing`, `authentication_error` including HTTP 400 `API_KEY_INVALID`, `permission_denied`, `model_not_found`, `model_not_supported`, `rate_limited` vs `quota_exceeded`, `provider_unavailable`, `provider_error`, `timeout`, `aborted`) with secret redaction and proper body-read timeout/abort propagation.
  - Improved SSE streaming & non-streaming reliability: multi-line SSE frame & EOF buffer flush, multi-line non-SSE JSON / JSON-array error detection, thinking-part (`thought: true`) filtering, prompt/candidate safety-block error surfacing, and empty response rejection.
- **Server-Side Discovery & Validation (`apps/api/src/ai-settings/service.ts` & `apps/api/src/routes/ai-settings.ts`):**
  - Added `listGeminiModels` with `x-goog-api-key` header auth and `nextPageToken` pagination, evaluating `supportedGenerationMethods` (`generateContent`) and excluding specialized non-text models (`embedContent`, `predict`, `bidiGenerateContent`, `-native-audio`, `-tts`, `-image`, `imagen`, `veo`, `aqa`).
  - Added `GET /api/v1/settings/ai-providers/:provider/models` (`DiscoverAiProviderModelsResponseSchema`), short-TTL server-side model cache, strict model validation on `PUT /api/v1/settings/ai-providers/gemini`, and real minimal `:generateContent` verification on `POST /api/v1/settings/ai-providers/gemini/test`.
- **Settings UI & Error Localization (`apps/web/src/apps/settings/SettingsApp.tsx` & `apps/web/src/i18n/translate.ts`):**
  - Replaced hardcoded Gemini `<datalist>` suggestions with live model fetching, searchable compatible-model selector, capability/token-limit metadata, separate incompatible-model list, unavailable-saved-model warnings, and full English/Persian translations.
  - Preserved unsaved form edits (API key, Base URL, selected model) across **Test Connection** and **Active Provider** selection, preserved selected model and prior model list on refresh failures, and mapped all Gemini error codes (`api_key_missing`, `permission_denied`, `model_not_found`, `model_not_supported`, `quota_exceeded`) in `KNOWN_ERROR_CODE_KEYS`.

---

## 3. Automated Verification Results (2026-12-14)

- `npm --workspace=@ois/contracts test`: **3/3 passed** (`tsx --test src/*.test.ts`).
- `npm --workspace=@ois/config test`: **6/6 passed** (`tsx --test src/env.test.ts`).
- `npm --workspace=@ois/api test`: **34/34 passed across 11 suites** (`tsx --test src/ai-gateway/*.test.ts src/chief-ai/*.test.ts src/ai-settings/*.test.ts src/discovery/*.test.ts`).
- `npm --workspace=@ois/web test`: **37/37 passed across 9 suites** (`tsx --test src/desktop/*.test.ts src/apps/chief-ai/*.test.ts src/i18n/*.test.ts src/apps/settings/*.test.ts src/apps/discovery/*.test.ts`).
- `npm run lint`: **exit 0** (root `tsc --noEmit` + `@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web` typechecks).
- `npm run build`: **exit 0** (`vite build`).
- `prisma validate` & `npm run db:generate`: **exit 0** (schema validated and Prisma Client `6.19.3` regenerated).

---

## 4. Known Limitations & Remaining Acceptance Verification

1. **PostgreSQL not provisioned in container shell:** `DATABASE_URL` is unset in the AI Studio container shell, so `prisma migrate deploy` and live PostgreSQL CRUD queries were verified via schema validation, Prisma client generation, and in-memory repository-backed API integration tests rather than a live Postgres server in the shell.
2. **Live external AI providers not invoked in container:** Connectivity testing, streaming, error redaction, and dynamic provider switching across Gemini, OpenAI, and Ollama were verified via deterministic mocked `fetch` HTTP/SSE tests rather than live external provider endpoints or a live Ollama daemon.
3. **Interactive browser E2E inspection pending:** Live desktop browser verification (Persian/English RTL/LTR switching, Settings AI provider forms, SSE streaming, Stop/Retry, light/dark themes, mobile layout) and formal user acceptance review remain pending.
4. **Git unavailable in container:** `.git` metadata is absent in the AI Studio workspace, so no commit or push to GitHub `main` has occurred.

