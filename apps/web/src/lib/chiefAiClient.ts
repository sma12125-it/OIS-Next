import {
  ChiefAiApiErrorResponseSchema,
  ChiefAiConversationDetailSchema,
  ChiefAiConversationListResponseSchema,
  ChiefAiConversationResponseSchema,
  ChiefAiSseEventSchema,
  ChiefAiStatusResponseSchema,
  DeleteChiefAiConversationResponseSchema,
  RenameChiefAiConversationResponseSchema,
  type ChiefAiConversationDetail,
  type ChiefAiConversationSummary,
  type ChiefAiSseEvent,
  type ChiefAiStatusResponse,
} from '@ois/contracts';
import { resolveApiUrl } from './apiConfig.ts';

export class ChiefAiClientError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(params: {
    code: string;
    message: string;
    statusCode: number;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = 'ChiefAiClientError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
  }
}

export interface ChiefAiClient {
  fetchStatus(): Promise<ChiefAiStatusResponse>;
  listConversations(): Promise<ChiefAiConversationSummary[]>;
  createConversation(title?: string): Promise<ChiefAiConversationDetail>;
  getConversation(conversationId: string): Promise<ChiefAiConversationDetail>;
  renameConversation(conversationId: string, title: string): Promise<ChiefAiConversationSummary>;
  deleteConversation(conversationId: string): Promise<void>;
  streamMessage(
    conversationId: string,
    content: string,
    onEvent: (event: ChiefAiSseEvent) => void,
    signal?: AbortSignal,
  ): Promise<void>;
  streamRetry(
    conversationId: string,
    onEvent: (event: ChiefAiSseEvent) => void,
    signal?: AbortSignal,
  ): Promise<void>;
}

async function parseErrorResponse(response: Response): Promise<ChiefAiClientError> {
  try {
    const body: unknown = await response.json();
    const parsed = ChiefAiApiErrorResponseSchema.safeParse(body);
    if (parsed.success) {
      return new ChiefAiClientError({
        code: parsed.data.code,
        message: parsed.data.message,
        statusCode: response.status,
        retryable: parsed.data.retryable ?? response.status >= 500,
      });
    }
  } catch {
    // Fall through to generic status message
  }

  return new ChiefAiClientError({
    code: response.status === 503 ? 'database_unavailable' : 'request_failed',
    message: `Request failed with HTTP status ${response.status}.`,
    statusCode: response.status,
    retryable: response.status >= 500,
  });
}

async function requestJson<T>(
  url: string,
  init: RequestInit,
  parse: (body: unknown) => T,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ChiefAiClientError({
      code: 'invalid_response',
      message: `Expected JSON response from ${url}.`,
      statusCode: response.status,
      retryable: true,
    });
  }

  const body: unknown = await response.json();
  return parse(body);
}

export function createSseEventParser(onEvent: (event: ChiefAiSseEvent) => void): {
  push: (chunk: string) => void;
  flush: () => void;
} {
  let buffer = '';

  const processFrame = (frame: string): void => {
    const lines = frame.split(/\r?\n/);
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) {
      return;
    }

    const rawJson = dataLines.join('\n').trim();
    if (!rawJson) {
      return;
    }

    const parsedJson: unknown = JSON.parse(rawJson);
    const validated = ChiefAiSseEventSchema.safeParse(parsedJson);
    if (validated.success) {
      onEvent(validated.data);
    }
  };

  return {
    push(chunk: string): void {
      buffer += chunk;
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';
      for (const frame of frames) {
        if (frame.trim().length > 0) {
          processFrame(frame);
        }
      }
    },
    flush(): void {
      if (buffer.trim().length > 0) {
        processFrame(buffer);
      }
      buffer = '';
    },
  };
}

async function consumeSsePost(
  url: string,
  bodyPayload: unknown,
  onEvent: (event: ChiefAiSseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: bodyPayload !== undefined ? JSON.stringify(bodyPayload) : undefined,
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (!response.body) {
    throw new ChiefAiClientError({
      code: 'stream_error',
      message: 'Streaming response body was not available.',
      statusCode: response.status,
      retryable: true,
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createSseEventParser(onEvent);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.flush();
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export function createChiefAiHttpClient(
  basePath = resolveApiUrl('/api/v1/chief-ai'),
): ChiefAiClient {
  return {
    fetchStatus() {
      return requestJson(`${basePath}/status`, { method: 'GET' }, (body) =>
        ChiefAiStatusResponseSchema.parse(body),
      );
    },

    listConversations() {
      return requestJson(`${basePath}/conversations`, { method: 'GET' }, (body) =>
        ChiefAiConversationListResponseSchema.parse(body).conversations,
      );
    },

    createConversation(title?: string) {
      return requestJson(
        `${basePath}/conversations`,
        {
          method: 'POST',
          body: JSON.stringify(title ? { title } : {}),
        },
        (body) => ChiefAiConversationResponseSchema.parse(body).conversation,
      );
    },

    getConversation(conversationId: string) {
      return requestJson(
        `${basePath}/conversations/${encodeURIComponent(conversationId)}`,
        { method: 'GET' },
        (body) => ChiefAiConversationDetailSchema.parse((body as { conversation: unknown }).conversation),
      );
    },

    renameConversation(conversationId: string, title: string) {
      return requestJson(
        `${basePath}/conversations/${encodeURIComponent(conversationId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ title }),
        },
        (body) => RenameChiefAiConversationResponseSchema.parse(body).conversation,
      );
    },

    async deleteConversation(conversationId: string) {
      await requestJson(
        `${basePath}/conversations/${encodeURIComponent(conversationId)}`,
        { method: 'DELETE' },
        (body) => DeleteChiefAiConversationResponseSchema.parse(body),
      );
    },

    streamMessage(conversationId, content, onEvent, signal) {
      return consumeSsePost(
        `${basePath}/conversations/${encodeURIComponent(conversationId)}/messages/stream`,
        { content },
        onEvent,
        signal,
      );
    },

    streamRetry(conversationId, onEvent, signal) {
      return consumeSsePost(
        `${basePath}/conversations/${encodeURIComponent(conversationId)}/retry/stream`,
        undefined,
        onEvent,
        signal,
      );
    },
  };
}

export const defaultChiefAiClient: ChiefAiClient = createChiefAiHttpClient();
