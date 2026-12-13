export const AI_GATEWAY_ERROR_CODES = [
  'configuration_error',
  'api_key_missing',
  'invalid_request',
  'authentication_error',
  'permission_denied',
  'model_not_found',
  'model_not_supported',
  'rate_limited',
  'quota_exceeded',
  'timeout',
  'aborted',
  'provider_unavailable',
  'provider_error',
] as const;

export type AiGatewayErrorCode = (typeof AI_GATEWAY_ERROR_CODES)[number];

export interface AiGatewayErrorOptions {
  code: AiGatewayErrorCode;
  message: string;
  provider?: string;
  retryable?: boolean;
  cause?: unknown;
}

export interface NormalizedAiErrorPayload {
  code: AiGatewayErrorCode;
  message: string;
  provider?: string;
  retryable: boolean;
}

const DEFAULT_STATUS_BY_CODE: Record<AiGatewayErrorCode, number> = {
  configuration_error: 500,
  api_key_missing: 400,
  invalid_request: 400,
  authentication_error: 401,
  permission_denied: 403,
  model_not_found: 404,
  model_not_supported: 400,
  rate_limited: 429,
  quota_exceeded: 429,
  timeout: 504,
  aborted: 499,
  provider_unavailable: 503,
  provider_error: 502,
};

const DEFAULT_RETRYABLE_BY_CODE: Record<AiGatewayErrorCode, boolean> = {
  configuration_error: false,
  api_key_missing: false,
  invalid_request: false,
  authentication_error: false,
  permission_denied: false,
  model_not_found: false,
  model_not_supported: false,
  rate_limited: true,
  quota_exceeded: true,
  timeout: true,
  aborted: false,
  provider_unavailable: true,
  provider_error: false,
};

export class AiGatewayError extends Error {
  readonly code: AiGatewayErrorCode;
  readonly provider?: string;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(options: AiGatewayErrorOptions) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'AiGatewayError';
    this.code = options.code;
    this.provider = options.provider;
    this.statusCode = DEFAULT_STATUS_BY_CODE[options.code];
    this.retryable = options.retryable ?? DEFAULT_RETRYABLE_BY_CODE[options.code];
  }

  toSafeJSON(): NormalizedAiErrorPayload {
    return {
      code: this.code,
      message: this.message,
      ...(this.provider ? { provider: this.provider } : {}),
      retryable: this.retryable,
    };
  }
}

export interface ErrorNormalizationContext {
  provider?: string;
  timedOut?: boolean;
  aborted?: boolean;
}

function isAbortLikeError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  return error.name === 'AbortError' || error.name === 'TimeoutError';
}

export function normalizeAiGatewayError(
  error: unknown,
  context: ErrorNormalizationContext = {},
): AiGatewayError {
  if (context.timedOut) {
    return error instanceof AiGatewayError && error.code === 'timeout'
      ? error
      : new AiGatewayError({
          code: 'timeout',
          message:
            error instanceof Error && error.message.trim().length > 0
              ? error.message
              : 'AI provider request timed out.',
          provider: context.provider ?? (error instanceof AiGatewayError ? error.provider : undefined),
          cause: error,
        });
  }

  if (context.aborted) {
    return error instanceof AiGatewayError && error.code === 'aborted'
      ? error
      : new AiGatewayError({
          code: 'aborted',
          message: 'AI provider request was cancelled.',
          provider: context.provider ?? (error instanceof AiGatewayError ? error.provider : undefined),
          cause: error,
        });
  }

  if (error instanceof AiGatewayError) {
    if (error.provider || !context.provider) {
      return error;
    }

    return new AiGatewayError({
      code: error.code,
      message: error.message,
      provider: context.provider,
      retryable: error.retryable,
      cause: error.cause,
    });
  }

  if (isAbortLikeError(error)) {
    return new AiGatewayError({
      code: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'aborted',
      message:
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'AI provider request was aborted.',
      provider: context.provider,
      cause: error,
    });
  }

  const safeMessage =
    error instanceof Error && error.message.trim().length > 0
      ? error.message
      : 'An unexpected AI provider error occurred.';

  return new AiGatewayError({
    code: 'provider_error',
    message: safeMessage,
    provider: context.provider,
    cause: error,
  });
}
