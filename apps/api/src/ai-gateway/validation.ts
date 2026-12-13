import { z } from 'zod';
import { AiGatewayError } from './errors.ts';
import type { AiGatewayRequest } from './types.ts';

export const AiRoleSchema = z.enum(['system', 'user', 'assistant']);

export const AiMessageSchema = z.object({
  role: AiRoleSchema,
  content: z.string().trim().min(1, 'Message content must not be empty.'),
});

export const AiGatewayRequestSchema = z.object({
  messages: z.array(AiMessageSchema).min(1, 'At least one message is required.'),
  systemPrompt: z.string().trim().min(1).optional(),
  model: z.string().trim().min(1).optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().positive().optional(),
  timeoutMs: z.number().int().min(1).max(300_000).optional(),
  requestId: z.string().trim().min(1).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

export type ValidatedAiGatewayInput = z.infer<typeof AiGatewayRequestSchema>;

export function validateAiGatewayRequest(request: AiGatewayRequest): ValidatedAiGatewayInput {
  const parsed = AiGatewayRequestSchema.safeParse({
    messages: request.messages,
    systemPrompt: request.systemPrompt,
    model: request.model,
    temperature: request.temperature,
    maxTokens: request.maxTokens,
    timeoutMs: request.timeoutMs,
    requestId: request.requestId,
    metadata: request.metadata,
  });

  if (!parsed.success) {
    const issueSummary = parsed.error.issues
      .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
      .join('; ');

    throw new AiGatewayError({
      code: 'invalid_request',
      message: `Invalid AI Gateway request: ${issueSummary}`,
      cause: parsed.error,
    });
  }

  return parsed.data;
}
