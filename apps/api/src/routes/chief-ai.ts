import { Router, type Request, type Response } from 'express';
import {
  ChiefAiApiErrorResponseSchema,
  ChiefAiConversationListResponseSchema,
  ChiefAiConversationMessagesResponseSchema,
  ChiefAiConversationResponseSchema,
  ChiefAiStatusResponseSchema,
  CreateChiefAiConversationRequestSchema,
  DeleteChiefAiConversationResponseSchema,
  RenameChiefAiConversationRequestSchema,
  RenameChiefAiConversationResponseSchema,
  SendChiefAiMessageRequestSchema,
  SendChiefAiMessageResponseSchema,
  type ChiefAiSseEvent,
} from '@ois/contracts';
import { ChiefAiServiceError, type ChiefAiService } from '../chief-ai/service.ts';

function sendApiError(
  res: Response,
  statusCode: number,
  params: { code: string; message: string; retryable?: boolean; details?: string[] },
): void {
  const payload = ChiefAiApiErrorResponseSchema.parse({
    error: params.code,
    code: params.code,
    message: params.message,
    ...(params.retryable !== undefined ? { retryable: params.retryable } : {}),
    ...(params.details ? { details: params.details } : {}),
  });

  res.status(statusCode).json(payload);
}

function handleRouteError(res: Response, error: unknown): void {
  if (error instanceof ChiefAiServiceError) {
    sendApiError(res, error.statusCode, {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
    });
    return;
  }

  sendApiError(res, 500, {
    code: 'internal_server_error',
    message: 'An unexpected internal error occurred.',
  });
}

function writeSseEvent(res: Response, event: ChiefAiSseEvent): void {
  if (res.writableEnded || res.destroyed) {
    return;
  }
  res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
}

function validateConversationId(req: Request, res: Response): string | null {
  const raw = req.params.conversationId;
  const conversationId = typeof raw === 'string' ? raw.trim() : '';
  if (!conversationId || conversationId.length > 128) {
    sendApiError(res, 400, {
      code: 'invalid_request',
      message: 'A valid conversationId path parameter is required.',
    });
    return null;
  }
  return conversationId;
}

async function pumpSseIterable(
  res: Response,
  conversationId: string,
  createIterable: (signal: AbortSignal) => AsyncIterable<ChiefAiSseEvent>,
): Promise<void> {
  const abortController = new AbortController();
  const onClose = (): void => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  res.on('close', onClose);

  try {
    const iterator = createIterable(abortController.signal)[Symbol.asyncIterator]();
    const firstStep = await iterator.next();

    if (abortController.signal.aborted || res.writableEnded || res.destroyed) {
      await iterator.return?.().catch(() => {});
      return;
    }

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    if (!firstStep.done) {
      writeSseEvent(res, firstStep.value);
    }

    while (!firstStep.done) {
      const nextStep = await iterator.next();
      if (nextStep.done) {
        break;
      }
      if (res.writableEnded || res.destroyed) {
        await iterator.return?.().catch(() => {});
        break;
      }
      writeSseEvent(res, nextStep.value);
    }

    if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  } catch (error) {
    if (!res.headersSent) {
      handleRouteError(res, error);
      return;
    }

    if (!res.writableEnded && !res.destroyed) {
      writeSseEvent(res, {
        type: 'error',
        conversationId,
        error: {
          code: error instanceof ChiefAiServiceError ? error.code : 'stream_error',
          message:
            error instanceof ChiefAiServiceError
              ? error.message
              : 'Stream terminated unexpectedly.',
          retryable: error instanceof ChiefAiServiceError ? error.retryable : false,
        },
      });
      res.end();
    }
  } finally {
    res.off('close', onClose);
  }
}

export function createChiefAiRouter(service: ChiefAiService): Router {
  const router = Router();

  router.get('/status', async (_req, res) => {
    try {
      const status = await service.getStatus();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(ChiefAiStatusResponseSchema.parse(status));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/conversations', async (_req, res) => {
    try {
      const conversations = await service.listConversations();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(ChiefAiConversationListResponseSchema.parse({ conversations }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.post('/conversations', async (req, res) => {
    const parsed = CreateChiefAiConversationRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid conversation creation payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      const conversation = await service.createConversation(parsed.data.title);
      res.status(201).json(ChiefAiConversationResponseSchema.parse({ conversation }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/conversations/:conversationId', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    try {
      const conversation = await service.getConversation(conversationId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(ChiefAiConversationResponseSchema.parse({ conversation }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/conversations/:conversationId/messages', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    try {
      const messages = await service.getMessages(conversationId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(
        ChiefAiConversationMessagesResponseSchema.parse({ conversationId, messages }),
      );
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/conversations/:conversationId', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    const parsed = RenameChiefAiConversationRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid conversation rename payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      const conversation = await service.renameConversation(conversationId, parsed.data.title);
      res.status(200).json(RenameChiefAiConversationResponseSchema.parse({ conversation }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/conversations/:conversationId', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    try {
      await service.deleteConversation(conversationId);
      res.status(200).json(
        DeleteChiefAiConversationResponseSchema.parse({ deleted: true, id: conversationId }),
      );
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.post('/conversations/:conversationId/messages', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    const parsed = SendChiefAiMessageRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid message payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    const abortController = new AbortController();
    const onClose = (): void => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', onClose);

    try {
      const result = await service.sendMessage(
        conversationId,
        parsed.data.content,
        abortController.signal,
      );
      res.status(201).json(SendChiefAiMessageResponseSchema.parse(result));
    } catch (error) {
      if (!res.writableEnded) {
        handleRouteError(res, error);
      }
    } finally {
      res.off('close', onClose);
    }
  });

  router.post('/conversations/:conversationId/messages/stream', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    const parsed = SendChiefAiMessageRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid streaming message payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    await pumpSseIterable(res, conversationId, (signal) =>
      service.streamMessage(conversationId, parsed.data.content, signal),
    );
  });

  router.post('/conversations/:conversationId/retry/stream', async (req, res) => {
    const conversationId = validateConversationId(req, res);
    if (!conversationId) {
      return;
    }

    await pumpSseIterable(res, conversationId, (signal) =>
      service.streamRetry(conversationId, signal),
    );
  });

  return router;
}
