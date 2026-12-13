import { z } from 'zod';

export const ChiefAiMessageRoleSchema = z.enum(['user', 'assistant']);
export type ChiefAiMessageRole = z.infer<typeof ChiefAiMessageRoleSchema>;

export const ChiefAiMessageStatusSchema = z.enum([
  'streaming',
  'completed',
  'interrupted',
  'failed',
]);
export type ChiefAiMessageStatus = z.infer<typeof ChiefAiMessageStatusSchema>;

export const ChiefAiRuntimeModeSchema = z.enum(['mock', 'live']);
export type ChiefAiRuntimeMode = z.infer<typeof ChiefAiRuntimeModeSchema>;

export const ChiefAiPersistenceStatusSchema = z.enum([
  'connected',
  'unconfigured',
  'unavailable',
]);
export type ChiefAiPersistenceStatus = z.infer<typeof ChiefAiPersistenceStatusSchema>;

export const ChiefAiStatusResponseSchema = z.object({
  ai: z.object({
    mode: ChiefAiRuntimeModeSchema,
    provider: z.string().min(1),
    model: z.string().min(1),
    streaming: z.boolean(),
    configured: z.boolean(),
    message: z.string().min(1),
  }),
  persistence: z.object({
    status: ChiefAiPersistenceStatusSchema,
    persistent: z.boolean(),
    provider: z.literal('postgresql'),
    message: z.string().min(1),
  }),
});
export type ChiefAiStatusResponse = z.infer<typeof ChiefAiStatusResponseSchema>;

export const ChiefAiMessageSchema = z.object({
  id: z.string().min(1),
  conversationId: z.string().min(1),
  sequence: z.number().int().positive(),
  role: ChiefAiMessageRoleSchema,
  content: z.string(),
  status: ChiefAiMessageStatusSchema,
  provider: z.string().nullable(),
  model: z.string().nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ChiefAiMessage = z.infer<typeof ChiefAiMessageSchema>;

export const ChiefAiConversationSummarySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  messageCount: z.number().int().nonnegative(),
  lastMessagePreview: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type ChiefAiConversationSummary = z.infer<typeof ChiefAiConversationSummarySchema>;

export const ChiefAiConversationDetailSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  messages: z.array(ChiefAiMessageSchema),
});
export type ChiefAiConversationDetail = z.infer<typeof ChiefAiConversationDetailSchema>;

export const ChiefAiConversationListResponseSchema = z.object({
  conversations: z.array(ChiefAiConversationSummarySchema),
});
export type ChiefAiConversationListResponse = z.infer<typeof ChiefAiConversationListResponseSchema>;

export const ChiefAiConversationResponseSchema = z.object({
  conversation: ChiefAiConversationDetailSchema,
});
export type ChiefAiConversationResponse = z.infer<typeof ChiefAiConversationResponseSchema>;

export const ChiefAiConversationMessagesResponseSchema = z.object({
  conversationId: z.string().min(1),
  messages: z.array(ChiefAiMessageSchema),
});
export type ChiefAiConversationMessagesResponse = z.infer<
  typeof ChiefAiConversationMessagesResponseSchema
>;

export const CreateChiefAiConversationRequestSchema = z.object({
  title: z
    .preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().min(1).max(120).optional(),
    )
    .optional(),
});
export type CreateChiefAiConversationRequest = z.infer<
  typeof CreateChiefAiConversationRequestSchema
>;

export const RenameChiefAiConversationRequestSchema = z.object({
  title: z.string().trim().min(1, 'Conversation title must not be empty.').max(120),
});
export type RenameChiefAiConversationRequest = z.infer<
  typeof RenameChiefAiConversationRequestSchema
>;

export const RenameChiefAiConversationResponseSchema = z.object({
  conversation: ChiefAiConversationSummarySchema,
});
export type RenameChiefAiConversationResponse = z.infer<
  typeof RenameChiefAiConversationResponseSchema
>;

export const DeleteChiefAiConversationResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.string().min(1),
});
export type DeleteChiefAiConversationResponse = z.infer<
  typeof DeleteChiefAiConversationResponseSchema
>;

export const SendChiefAiMessageRequestSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message content must not be empty.')
    .max(8000, 'Message content exceeds maximum length of 8000 characters.'),
});
export type SendChiefAiMessageRequest = z.infer<typeof SendChiefAiMessageRequestSchema>;

export const SendChiefAiMessageResponseSchema = z.object({
  conversationId: z.string().min(1),
  conversationTitle: z.string().min(1),
  userMessage: ChiefAiMessageSchema,
  assistantMessage: ChiefAiMessageSchema,
});
export type SendChiefAiMessageResponse = z.infer<typeof SendChiefAiMessageResponseSchema>;

export const ChiefAiErrorDetailSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  retryable: z.boolean().default(false),
});
export type ChiefAiErrorDetail = z.infer<typeof ChiefAiErrorDetailSchema>;

export const ChiefAiApiErrorResponseSchema = z.object({
  error: z.string().min(1),
  code: z.string().min(1),
  message: z.string().min(1),
  retryable: z.boolean().optional(),
  details: z.array(z.string()).optional(),
});
export type ChiefAiApiErrorResponse = z.infer<typeof ChiefAiApiErrorResponseSchema>;

export const ChiefAiSseEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('session'),
    conversationId: z.string().min(1),
    conversationTitle: z.string().min(1),
    userMessage: ChiefAiMessageSchema,
    assistantMessage: ChiefAiMessageSchema,
    aiMode: ChiefAiRuntimeModeSchema,
    provider: z.string().min(1),
    model: z.string().min(1),
  }),
  z.object({
    type: z.literal('delta'),
    conversationId: z.string().min(1),
    messageId: z.string().min(1),
    text: z.string(),
    index: z.number().int().nonnegative(),
  }),
  z.object({
    type: z.literal('completed'),
    conversationId: z.string().min(1),
    message: ChiefAiMessageSchema,
  }),
  z.object({
    type: z.literal('interrupted'),
    conversationId: z.string().min(1),
    message: ChiefAiMessageSchema,
    reason: z.enum(['aborted', 'timeout']),
  }),
  z.object({
    type: z.literal('error'),
    conversationId: z.string().min(1),
    message: ChiefAiMessageSchema.optional(),
    error: ChiefAiErrorDetailSchema,
  }),
]);
export type ChiefAiSseEvent = z.infer<typeof ChiefAiSseEventSchema>;
