# OIS Next — M2-001: Vendor-Independent AI Gateway Foundation

| Field | Value |
|---|---|
| Milestone | M2 — Chief AI Platform |
| Task | M2-001 |
| Status | Implemented — Automated Verification Passed; Pending Acceptance Review (2026-12-13) |
| Repository | `sma12125-it/OIS-Next` |
| Baseline | Approved OIS Next Architecture (`docs/architecture/OIS-NEXT-ARCHITECTURE.md`) |
| Dependency | M0-001 and M1 (M1-001 through M1-005) — Completed and accepted |
| Primary area | `apps/api/src/ai-gateway/`, `packages/config/src/`, `.env.example` |
| Frontend impact | None |

---

## 1. Goal

Establish the backend **AI Gateway** foundation inside the Modular Monolith so all future intelligent capabilities (starting with Chief AI in subsequent M2 tasks) invoke AI capabilities through a single, typed, vendor-independent boundary.

This task builds the core abstraction, provider adapter contract, configuration-driven provider selection, SSE-compatible streaming model, normalized error/timeout/cancellation handling, and a deterministic mock provider for automated testing. It does **not** implement the Chief AI user interface, conversation persistence, or domain orchestration workflows yet.

## 2. Context and Architectural Alignment

Per `docs/architecture/OIS-NEXT-ARCHITECTURE.md` (Section 8 — AI Gateway Architecture, ADR-0002 Modular Monolith, and ADR-0007 Vendor-Independent AI Gateway):

- Business modules must not depend directly on AI vendor SDKs.
- Provider-specific logic belongs strictly inside isolated provider adapters.
- Gemini, OpenAI, Ollama, or other cloud/local providers must remain replaceable via configuration and adapters without changing application business modules.
- Deployment must remain independent of Google AI Studio and avoid speculative infrastructure (no microservices, Redis, Kafka, or Kubernetes).
- Server-Sent Events (SSE) are the initial streaming mechanism between backend and client, so the gateway streaming contract must map cleanly to SSE without coupling the gateway core to Express HTTP transport details.

## 3. Scope

### 3.1 Provider-independent AI Gateway interface

- Create a backend AI Gateway module (for example under `apps/api/src/ai-gateway/`) exposing a clean, vendor-neutral gateway interface (e.g., `AiGateway`) with:
  - Non-streaming generation (`generate(...)`).
  - Streaming generation (`stream(...)`).
  - Active provider / capability inspection (without exposing secret credentials).
- Keep the gateway independent of Express `Request`/`Response`, Prisma/database details, and any single AI vendor SDK.

### 3.2 Provider adapter contract

- Define a strict `AiProviderAdapter` interface implemented by all providers, covering:
  - Unique provider identifier and declared capability flags (such as streaming support and default model metadata).
  - Non-streaming text/message generation method.
  - Streaming generation method returning an async iterable stream of normalized events.
  - Clean handling of per-call options including model override, temperature/max-token hints (optional), timeout, and `AbortSignal`.
- Register adapters through an explicit registry/factory so adding or swapping a provider requires zero changes to gateway consumers.

### 3.3 Configuration-driven provider selection and environment secrets

- Extend `@ois/config` (`packages/config/src/env.ts`) and `.env.example` with validated, environment-driven AI Gateway settings:
  - Selected provider identifier (e.g., `AI_PROVIDER`, defaulting safely in development/test or validating explicitly).
  - Default model identifier and default request timeout (ms).
  - Environment-based secret configuration placeholders for optional external providers (API keys / base URLs), strictly read from `process.env` and never committed to source control or exposed to the frontend.
- Missing optional vendor credentials must **not** prevent the backend from booting when using health endpoints or the mock provider; fail fast with a normalized configuration error only when an unconfigured external provider is actually selected or invoked.

### 3.4 Typed request and response contracts

- Define strict TypeScript types (and Zod schemas where runtime validation at the gateway boundary is appropriate) for:
  - Messages (`system`, `user`, `assistant` roles and structured text content).
  - Gateway generation requests (messages, optional model override, optional system instruction, generation parameters, timeout override, `AbortSignal`, optional correlation/request metadata).
  - Normalized responses (`id`, `provider`, `model`, normalized output text/message, finish reason, optional token usage metrics).
- Ensure no raw vendor-specific payload shapes leak across the gateway boundary.

### 3.5 SSE-compatible streaming interface

- Define a normalized async stream contract (`AsyncIterable<AiStreamEvent>`) suitable for direct serialization over Express SSE in later M2 tasks, including typed events such as:
  - Stream start / metadata event (optional or initial).
  - Text delta chunk event.
  - Terminal completion event (with finish reason and optional usage).
  - Normalized error event (or deterministic error propagation).
- Ensure stream iteration stops promptly on consumer break, completion, timeout, or cancellation.

### 3.6 Timeout, cancellation, and normalized error handling

- Enforce configurable request timeouts (default from `@ois/config`, overridable per call) via composed `AbortController` / `AbortSignal`.
- Propagate caller `AbortSignal` cancellation cleanly to the active adapter for both `generate` and `stream` calls.
- Define a normalized `AiGatewayError` class and canonical error code taxonomy (e.g., `configuration_error`, `authentication_error`, `rate_limited`, `timeout`, `aborted`, `invalid_request`, `provider_unavailable`, `provider_error`), preserving safe diagnostic context without leaking secrets or raw vendor SDK exceptions.

### 3.7 Deterministic mock provider for automated tests

- Implement a built-in `mock` provider adapter inside the AI Gateway module so automated tests and offline development work deterministically without external network calls or vendor API keys.
- Support configurable mock behaviors for testing:
  - Deterministic non-streaming replies.
  - Multi-chunk streaming replies.
  - Controlled delay (for timeout and cancellation verification).
  - Controlled error injection (verifying normalized error mapping).

### 3.8 Automated verification

- Add focused backend unit/integration tests covering:
  - Configuration parsing and validation in `@ois/config`.
  - Configuration-driven provider resolution (including unknown/misconfigured provider errors).
  - Typed request validation and response normalization.
  - Streaming chunk delivery and terminal completion via the mock adapter.
  - Timeout enforcement, `AbortSignal` cancellation, and normalized error handling.

## 4. Likely Files and Change Areas

- `packages/config/src/env.ts` and `packages/config/src/env.test.ts`
- `.env.example`
- `apps/api/src/ai-gateway/` (gateway service, types/contracts, error taxonomy, adapter registry, mock adapter, unit tests)
- `apps/api/package.json` (only if a focused backend test script is needed; no unnecessary dependencies)

Inspect existing `packages/config`, `packages/contracts`, and `apps/api` conventions before editing.

## 5. Constraints and Out of Scope

- **No single-vendor lock-in:** The gateway core and `@ois/config` must not require any specific AI vendor SDK to build, boot, or pass tests.
- **No Chief AI UI or product features yet:** Do not add Chief AI desktop apps, chat components, conversation threads, or frontend hooks in this task.
- **No HTTP/SSE endpoints or Prisma persistence yet:** Do not add `/api/v1/chief-ai` routes, conversation tables, or Prisma migrations in this task (those belong to subsequent M2 tasks once the gateway foundation is accepted).
- **No M3–M6 features:** No Discovery, Consultant, Blueprint, Generation, or Runtime orchestration.
- **No speculative infrastructure:** Do not introduce microservices, Redis, Kafka, queues, vector databases, Kubernetes, or heavy AI orchestration frameworks.
- **No secret leakage:** Never commit real API keys, log secret values, or expose provider credentials to `@ois/web`.
- **Preserve existing M0 and M1 behavior:** Existing health routes, desktop shell, and tests must continue passing without regression.

## 6. Acceptance Criteria

1. A provider-independent AI Gateway interface and `AiProviderAdapter` contract exist inside `apps/api/src/ai-gateway/`.
2. Provider selection is driven by validated `@ois/config` environment configuration, with zero vendor-SDK imports in the gateway core or consumer boundary.
3. Typed request and response contracts normalize inputs, outputs, finish reasons, and optional usage metadata without leaking vendor-specific schemas.
4. Streaming returns a typed `AsyncIterable` of events cleanly consumable by future SSE routes.
5. Per-call / default timeouts and `AbortSignal` cancellations abort active requests/streams cleanly and surface normalized `AiGatewayError` codes.
6. A deterministic mock provider adapter is included and supports non-streaming responses, chunked streaming, simulated delays, and error scenarios without network calls or external API keys.
7. Environment secret configuration is documented cleanly in `.env.example` and validated safely in `@ois/config`, allowing the API server to boot without external AI keys when using non-AI or mock paths.
8. No Chief AI UI, HTTP conversation endpoints, database/Prisma schema changes, or single-vendor dependencies are introduced.
9. Focused automated tests cover gateway configuration, selection, `generate`, `stream`, timeouts, cancellation, and normalized error handling.
10. All workspace tests, typecheck, lint, and production build pass; report exact commands and actual outputs.

## 7. Required Implementation Workflow

1. Inspect `docs/architecture/OIS-NEXT-ARCHITECTURE.md` (Section 8), `packages/config/src/env.ts`, `packages/contracts/src/`, and `apps/api/src/`.
2. Implement the AI Gateway contracts, error taxonomy, adapter registry, mock provider, and configuration extensions with minimal, well-structured modules.
3. Write deterministic automated tests covering all gateway behaviors.
4. Run all workspace tests, typecheck, lint, and production build; verify `.env.example` contains no real secrets.
5. Update this document's status and completion record once implemented and verified, or record exact blockers if any remain.

## 8. Completion Report Requirements

Return:
- Summary of gateway interfaces, adapter contract, configuration schema, and mock provider.
- Exact files added or modified.
- Acceptance criteria verification summary.
- Exact test, typecheck, lint, and build commands with actual outputs.
- Confirmation that no Chief AI UI, conversation routes, Prisma/database changes, or single-vendor dependencies were introduced.
- Commit SHA and push status (or explicit limitation if Git is unavailable).

## 9. Execution record (2026-12-13)

### Implemented components and file paths

- `packages/config/src/env.ts`, `packages/config/src/index.ts`, `packages/config/src/env.test.ts`: Extended `ApiEnvSchema` and added `resolveAiGatewayConfig` and `AiGatewayConfig` / `AiProviderCredentialConfig` types.
- `.env.example`: Documented placeholder AI Gateway configuration and credential environment variables (`AI_PROVIDER`, `AI_DEFAULT_MODEL`, `AI_TIMEOUT_MS`, `AI_API_KEY`, `AI_BASE_URL`, `AI_OPENAI_API_KEY`, `AI_OPENAI_BASE_URL`, `AI_GEMINI_API_KEY`, `AI_OLLAMA_BASE_URL`).
- `apps/api/src/ai-gateway/types.ts`: Typed `AiGateway`, `AiProviderAdapter`, `AiGatewayRequest`, `AiGatewayResponse`, `AiStreamEvent`, `AiAdapterRequest`, `AiAdapterResponse`, `AiAdapterStreamChunk`, and `AiProviderCapabilities` contracts.
- `apps/api/src/ai-gateway/errors.ts`: Normalized `AiGatewayError` taxonomy (`configuration_error`, `invalid_request`, `authentication_error`, `rate_limited`, `timeout`, `aborted`, `provider_unavailable`, `provider_error`), `toSafeJSON()`, and `normalizeAiGatewayError`.
- `apps/api/src/ai-gateway/validation.ts`: Zod validation (`AiGatewayRequestSchema`, `validateAiGatewayRequest`) enforcing request invariants at the gateway boundary.
- `apps/api/src/ai-gateway/registry.ts`: `AiProviderRegistry` for configuration-driven provider resolution (`mock` registered by default) and safe factory initialization.
- `apps/api/src/ai-gateway/adapters/mock.ts`: Deterministic `createMockAiAdapter` supporting non-streaming responses, chunked streaming, simulated delays, cancellation, and error injection without network calls or API keys.
- `apps/api/src/ai-gateway/gateway.ts` & `apps/api/src/ai-gateway/index.ts`: `createAiGateway` delegation, composed timeout + `AbortSignal` execution scopes, SSE-ready `start`/`delta`/`completed` streaming, and barrel exports.
- `apps/api/src/ai-gateway/gateway.test.ts` & `apps/api/package.json`: Focused unit tests (`"test": "tsx --test src/ai-gateway/*.test.ts"`).

### Streaming, timeout, cancellation, and error behavior

- `stream()` emits typed `start`, indexed `delta`, and `completed` events over `AsyncIterable<AiStreamEvent>` while keeping HTTP/SSE transport decoupled.
- Both `generate()` and `stream()` compose caller `AbortSignal` and `timeoutMs` (`request.timeoutMs ?? env.AI_TIMEOUT_MS`), cleaning up timers/listeners in `finally` blocks (including early generator termination) and normalizing aborts to `aborted`, timeouts to `timeout`, and raw vendor exceptions to `provider_error`.

### Automated verification results

- `npm --workspace=@ois/config test`: **5/5 tests passed** (`tsx --test src/env.test.ts`).
- `npm --workspace=@ois/api test`: **11/11 tests passed** across 4 suites (`tsx --test src/ai-gateway/*.test.ts`).
- `npm --workspace=@ois/web test`: **20/20 tests passed** across 5 suites (`tsx --test src/desktop/*.test.ts`).
- `npm run lint` (`lint_applet`): **exit 0** (root `tsc --noEmit` + `@ois/contracts`, `@ois/config`, `@ois/ui`, `@ois/api`, `@ois/web` typechecks).
- `npm run build` (`compile_applet`): **exit 0** (`vite build`).

### Limitations and deferred items

- Concrete external vendor adapters (OpenAI, Gemini, Ollama), `/api/v1` HTTP/SSE routes, conversation persistence, and Chief AI UI are intentionally deferred to subsequent M2 tasks.
- `.git` metadata is unavailable in the AI Studio container; changes have not been committed or pushed to GitHub `main` and remain pending formal acceptance review.

### Subsequent M2 Chief AI Integration Note (2026-12-13)

- Core M2 Chief AI Platform implementation (`docs/tasks/OIS-NEXT-M2-CHIEF-AI.md`) built on this gateway without altering `createDefaultAiProviderRegistry()` (`['mock']`) or any M2-001 tests, adding concrete HTTP/SSE adapters (`apps/api/src/ai-gateway/adapters/openai-compatible.ts`, `apps/api/src/ai-gateway/adapters/gemini.ts`) and `createBuiltInAiProviderRegistry()` (`mock`, `openai`, `ollama`, `gemini`).

