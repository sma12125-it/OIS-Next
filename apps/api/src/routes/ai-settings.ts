import { Router, type Request, type Response } from 'express';
import {
  AiProviderIdSchema,
  ChiefAiApiErrorResponseSchema,
  ConfigurableAiProviderIdSchema,
  DeleteAiProviderConfigResponseSchema,
  DiscoverAiProviderModelsResponseSchema,
  RotateEncryptionKeysResponseSchema,
  SaveAiProviderConfigRequestSchema,
  SaveAiProviderConfigResponseSchema,
  SelectActiveAiProviderRequestSchema,
  SelectActiveAiProviderResponseSchema,
  TestAiProviderRequestSchema,
  TestAiProviderResponseSchema,
  AiProvidersSettingsResponseSchema,
  type ConfigurableAiProviderId,
} from '@ois/contracts';
import { AiSettingsServiceError, type AiSettingsService } from '../ai-settings/service.ts';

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

function handleSettingsError(res: Response, error: unknown): void {
  if (error instanceof AiSettingsServiceError) {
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

function parseConfigurableProviderParam(
  req: Request,
  res: Response,
): ConfigurableAiProviderId | null {
  const parsed = ConfigurableAiProviderIdSchema.safeParse(req.params.provider);
  if (!parsed.success) {
    sendApiError(res, 400, {
      code: 'invalid_request',
      message: 'Provider must be one of: gemini, openai, ollama.',
    });
    return null;
  }
  return parsed.data;
}

export function createAiSettingsRouter(service: AiSettingsService): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const settings = await service.getSettings();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(AiProvidersSettingsResponseSchema.parse(settings));
    } catch (error) {
      handleSettingsError(res, error);
    }
  });

  router.put('/active', async (req, res) => {
    const parsed = SelectActiveAiProviderRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid active provider selection payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      const result = await service.selectActiveProvider(parsed.data.provider);
      res.status(200).json(SelectActiveAiProviderResponseSchema.parse(result));
    } catch (error) {
      handleSettingsError(res, error);
    }
  });

  router.post('/rotate-keys', async (_req, res) => {
    try {
      const result = await service.rotateEncryptionKeys();
      res.status(200).json(RotateEncryptionKeysResponseSchema.parse(result));
    } catch (error) {
      handleSettingsError(res, error);
    }
  });

  router.put('/:provider', async (req, res) => {
    const provider = parseConfigurableProviderParam(req, res);
    if (!provider) {
      return;
    }

    const parsed = SaveAiProviderConfigRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid AI provider configuration payload.',
        details: parsed.error.issues.map((issue) => issue.message),
      });
      return;
    }

    try {
      const saved = await service.saveProviderConfig(provider, parsed.data);
      res.status(200).json(SaveAiProviderConfigResponseSchema.parse(saved));
    } catch (error) {
      handleSettingsError(res, error);
    }
  });

  router.delete('/:provider', async (req, res) => {
    const provider = parseConfigurableProviderParam(req, res);
    if (!provider) {
      return;
    }

    try {
      const result = await service.deleteProviderConfig(provider);
      res.status(200).json(DeleteAiProviderConfigResponseSchema.parse(result));
    } catch (error) {
      handleSettingsError(res, error);
    }
  });

  router.get('/:provider/models', async (req, res) => {
    const provider = parseConfigurableProviderParam(req, res);
    if (!provider) {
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
      const result = await service.discoverModels(provider, abortController.signal);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(DiscoverAiProviderModelsResponseSchema.parse(result));
    } catch (error) {
      if (!res.writableEnded) {
        handleSettingsError(res, error);
      }
    } finally {
      res.off('close', onClose);
    }
  });

  router.post('/:provider/test', async (req, res) => {
    const parsedProvider = AiProviderIdSchema.safeParse(req.params.provider);
    if (!parsedProvider.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Provider must be one of: mock, gemini, openai, ollama.',
      });
      return;
    }

    const parsedBody = TestAiProviderRequestSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid connection test payload.',
        details: parsedBody.error.issues.map((issue) => issue.message),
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
      const result = await service.testProviderConnection(
        parsedProvider.data,
        parsedBody.data,
        abortController.signal,
      );
      res.status(200).json(TestAiProviderResponseSchema.parse(result));
    } catch (error) {
      if (!res.writableEnded) {
        handleSettingsError(res, error);
      }
    } finally {
      res.off('close', onClose);
    }
  });

  return router;
}
