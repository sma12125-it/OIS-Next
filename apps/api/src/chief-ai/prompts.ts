import type { ChiefAiMessage } from '@ois/contracts';
import type { AiGatewayRequest, AiMessage } from '../ai-gateway/index.ts';

export const DEFAULT_CONVERSATION_TITLE = 'New Strategic Session';

export const DEFAULT_CONTEXT_MAX_MESSAGES = 16;
export const DEFAULT_CONTEXT_MAX_CHARS = 16_000;

export const CHIEF_AI_SYSTEM_PROMPT = [
  'You are Chief AI, the strategic intelligence assistant inside the OIS Next Organization Operating Environment.',
  'Help users articulate business objectives, diagnose operational bottlenecks, clarify constraints, and structure practical recommendations.',
  'Guidelines:',
  '1. Provide clear, structured, actionable analysis rather than generic acknowledgments.',
  '2. Ask focused clarifying questions when goals, scope, constraints, or success metrics are missing.',
  '3. Never claim direct access to live company databases, external ERPs, or autonomous execution engines that are not connected.',
  '4. Keep recommendations aligned with explicit human review and future OIS Discovery and Organization Blueprint workflows.',
  '5. Respond in the same language as the user (including natural Persian when addressed in Persian, or English when addressed in English).',
].join('\n');

export interface ContextSelectionOptions {
  maxMessages?: number;
  maxChars?: number;
}

export function deriveConversationTitle(firstUserMessage: string): string {
  const normalized = firstUserMessage.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return DEFAULT_CONVERSATION_TITLE;
  }

  if (normalized.length <= 56) {
    return normalized;
  }

  const sliced = normalized.slice(0, 56);
  const lastSpace = sliced.lastIndexOf(' ');
  const candidate = lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced;
  return `${candidate.trim()}…`;
}

export function selectContextMessages(
  history: readonly ChiefAiMessage[],
  options: ContextSelectionOptions = {},
): AiMessage[] {
  const maxMessages = options.maxMessages ?? DEFAULT_CONTEXT_MAX_MESSAGES;
  const maxChars = options.maxChars ?? DEFAULT_CONTEXT_MAX_CHARS;

  const eligible = history.filter(
    (msg) => msg.status === 'completed' && msg.content.trim().length > 0,
  );

  const selected: AiMessage[] = [];
  let charBudget = 0;

  for (let i = eligible.length - 1; i >= 0; i -= 1) {
    if (selected.length >= maxMessages) {
      break;
    }

    const msg = eligible[i];
    if (!msg) {
      continue;
    }

    const content = msg.content.trim();
    if (selected.length > 0 && charBudget + content.length > maxChars) {
      break;
    }

    const clippedContent =
      selected.length === 0 && content.length > maxChars
        ? content.slice(content.length - maxChars)
        : content;

    charBudget += clippedContent.length;
    selected.unshift({
      role: msg.role,
      content: clippedContent,
    });
  }

  return selected;
}

export function buildChiefAiGatewayRequest(params: {
  history: readonly ChiefAiMessage[];
  requestId: string;
  signal?: AbortSignal;
  systemPrompt?: string;
  contextOptions?: ContextSelectionOptions;
}): AiGatewayRequest {
  const messages = selectContextMessages(params.history, params.contextOptions);

  return {
    requestId: params.requestId,
    systemPrompt: params.systemPrompt ?? CHIEF_AI_SYSTEM_PROMPT,
    messages,
    signal: params.signal,
  };
}
