export type AiRole = 'system' | 'user' | 'assistant';

export interface AiMessage {
  role: AiRole;
  content: string;
}

export interface AiUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export type AiFinishReason = 'stop' | 'length' | 'cancelled';

export interface AiProviderCapabilities {
  streaming: boolean;
  systemPrompt: boolean;
  supportsModelOverride: boolean;
}

export interface AiGatewayRequest {
  messages: AiMessage[];
  systemPrompt?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  requestId?: string;
  metadata?: Record<string, string>;
}

export interface AiGatewayResponse {
  id: string;
  provider: string;
  model: string;
  content: string;
  finishReason: AiFinishReason;
  usage?: AiUsage;
}

export type AiStreamEvent =
  | {
      type: 'start';
      id: string;
      provider: string;
      model: string;
    }
  | {
      type: 'delta';
      id: string;
      text: string;
      index: number;
    }
  | {
      type: 'completed';
      id: string;
      provider: string;
      model: string;
      content: string;
      finishReason: AiFinishReason;
      usage?: AiUsage;
    };

export interface AiAdapterRequest {
  requestId: string;
  model: string;
  messages: AiMessage[];
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  signal: AbortSignal;
  metadata?: Record<string, string>;
}

export interface AiAdapterResponse {
  id?: string;
  model?: string;
  content: string;
  finishReason?: AiFinishReason;
  usage?: AiUsage;
}

export interface AiAdapterStreamChunk {
  text?: string;
  finishReason?: AiFinishReason;
  usage?: AiUsage;
}

export interface AiProviderAdapter {
  readonly id: string;
  readonly defaultModel: string;
  readonly capabilities: AiProviderCapabilities;
  generate(request: AiAdapterRequest): Promise<AiAdapterResponse>;
  stream(request: AiAdapterRequest): AsyncIterable<AiAdapterStreamChunk>;
}

export interface AiProviderSummary {
  id: string;
  defaultModel: string;
  capabilities: AiProviderCapabilities;
}

export interface AiGateway {
  getActiveProvider(): AiProviderSummary;
  listRegisteredProviders(): string[];
  generate(request: AiGatewayRequest): Promise<AiGatewayResponse>;
  stream(request: AiGatewayRequest): AsyncIterable<AiStreamEvent>;
}
