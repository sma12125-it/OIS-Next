import { Router, type Request, type Response } from 'express';
import {
  AcceptDiscoverySuggestionRequestSchema,
  ApproveDiscoveryGoalRequestSchema,
  ChiefAiApiErrorResponseSchema,
  CreateAssumptionRequestSchema,
  CreateDiscoveryProjectRequestSchema,
  CreateRiskRequestSchema,
  CreateStakeholderRequestSchema,
  CreateSuccessMetricRequestSchema,
  DeleteDiscoveryProjectResponseSchema,
  DiscoveryAssistStreamRequestSchema,
  DiscoveryExtractRequestSchema,
  DiscoveryExtractResponseSchema,
  DiscoveryGoalVersionsResponseSchema,
  DiscoveryProjectListResponseSchema,
  DiscoveryProjectResponseSchema,
  M4DiscoveryHandoffSchema,
  UpdateAssumptionRequestSchema,
  UpdateDiscoveryGoalRequestSchema,
  UpdateDiscoveryProjectRequestSchema,
  UpdateRiskRequestSchema,
  UpdateStakeholderRequestSchema,
  UpdateSuccessMetricRequestSchema,
  ValidateDiscoveryGoalRequestSchema,
  type ChiefAiSseEvent,
} from '@ois/contracts';
import { ChiefAiServiceError } from '../chief-ai/service.ts';
import { DiscoveryServiceError, type DiscoveryService } from '../discovery/service.ts';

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
  if (error instanceof DiscoveryServiceError || error instanceof ChiefAiServiceError) {
    sendApiError(res, error.statusCode, {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
      details: error instanceof DiscoveryServiceError ? error.details : undefined,
    });
    return;
  }

  sendApiError(res, 500, {
    code: 'internal_server_error',
    message: 'An unexpected internal error occurred.',
  });
}

function validateIdParam(req: Request, res: Response, key: string): string | null {
  const raw = req.params[key];
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value || value.length > 128) {
    sendApiError(res, 400, {
      code: 'invalid_request',
      message: `A valid ${key} path parameter is required.`,
    });
    return null;
  }
  return value;
}

function writeSseEvent(res: Response, event: ChiefAiSseEvent): void {
  if (res.writableEnded || res.destroyed) {
    return;
  }
  res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
}

export function createDiscoveryRouter(service: DiscoveryService): Router {
  const router = Router();

  router.get('/projects', async (req, res) => {
    const includeArchived = req.query.includeArchived === 'true';
    try {
      const projects = await service.listProjects(includeArchived);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(DiscoveryProjectListResponseSchema.parse({ projects }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.post('/projects', async (req, res) => {
    const parsed = CreateDiscoveryProjectRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid discovery project creation payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    try {
      const project = await service.createProject(parsed.data);
      res.status(201).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/projects/:projectId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    try {
      const project = await service.getProject(projectId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = UpdateDiscoveryProjectRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid discovery project update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    try {
      const project = await service.updateProject(projectId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.post('/projects/:projectId/archive', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    try {
      const project = await service.archiveProject(projectId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/projects/:projectId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    try {
      await service.deleteProject(projectId);
      res.status(200).json(
        DeleteDiscoveryProjectResponseSchema.parse({ deleted: true, id: projectId }),
      );
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId/goal', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = UpdateDiscoveryGoalRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid business goal update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    try {
      const project = await service.updateGoal(projectId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Stakeholders
  router.post('/projects/:projectId/stakeholders', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }
    const parsed = CreateStakeholderRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid stakeholder payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.addStakeholder(projectId, parsed.data);
      res.status(201).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId/stakeholders/:stakeholderId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const stakeholderId = validateIdParam(req, res, 'stakeholderId');
    if (!projectId || !stakeholderId) {
      return;
    }
    const parsed = UpdateStakeholderRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid stakeholder update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.updateStakeholder(projectId, stakeholderId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/projects/:projectId/stakeholders/:stakeholderId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const stakeholderId = validateIdParam(req, res, 'stakeholderId');
    if (!projectId || !stakeholderId) {
      return;
    }
    try {
      const project = await service.deleteStakeholder(projectId, stakeholderId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Success Metrics
  router.post('/projects/:projectId/metrics', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }
    const parsed = CreateSuccessMetricRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid success metric payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.addSuccessMetric(projectId, parsed.data);
      res.status(201).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId/metrics/:metricId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const metricId = validateIdParam(req, res, 'metricId');
    if (!projectId || !metricId) {
      return;
    }
    const parsed = UpdateSuccessMetricRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid success metric update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.updateSuccessMetric(projectId, metricId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/projects/:projectId/metrics/:metricId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const metricId = validateIdParam(req, res, 'metricId');
    if (!projectId || !metricId) {
      return;
    }
    try {
      const project = await service.deleteSuccessMetric(projectId, metricId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Assumptions
  router.post('/projects/:projectId/assumptions', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }
    const parsed = CreateAssumptionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid assumption payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.addAssumption(projectId, parsed.data);
      res.status(201).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId/assumptions/:assumptionId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const assumptionId = validateIdParam(req, res, 'assumptionId');
    if (!projectId || !assumptionId) {
      return;
    }
    const parsed = UpdateAssumptionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid assumption update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.updateAssumption(projectId, assumptionId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/projects/:projectId/assumptions/:assumptionId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const assumptionId = validateIdParam(req, res, 'assumptionId');
    if (!projectId || !assumptionId) {
      return;
    }
    try {
      const project = await service.deleteAssumption(projectId, assumptionId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Risks & Dependencies
  router.post('/projects/:projectId/risks', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }
    const parsed = CreateRiskRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid risk or dependency payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.addRisk(projectId, parsed.data);
      res.status(201).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.patch('/projects/:projectId/risks/:riskId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const riskId = validateIdParam(req, res, 'riskId');
    if (!projectId || !riskId) {
      return;
    }
    const parsed = UpdateRiskRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid risk or dependency update payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }
    try {
      const project = await service.updateRisk(projectId, riskId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.delete('/projects/:projectId/risks/:riskId', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const riskId = validateIdParam(req, res, 'riskId');
    if (!projectId || !riskId) {
      return;
    }
    try {
      const project = await service.deleteRisk(projectId, riskId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Chief AI Contextual Assistance (SSE via ChiefAiService)
  router.post('/projects/:projectId/assist/stream', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = DiscoveryAssistStreamRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid discovery assistance message payload.',
        details: parsed.error.issues.map((i) => i.message),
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
      const iterable = await service.assistStream(
        projectId,
        parsed.data,
        abortController.signal,
      );
      const iterator = iterable[Symbol.asyncIterator]();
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
      } else if (!res.writableEnded && !res.destroyed) {
        writeSseEvent(res, {
          type: 'error',
          conversationId: projectId,
          error: {
            code:
              error instanceof DiscoveryServiceError || error instanceof ChiefAiServiceError
                ? error.code
                : 'stream_error',
            message:
              error instanceof DiscoveryServiceError || error instanceof ChiefAiServiceError
                ? error.message
                : 'Stream terminated unexpectedly.',
            retryable: false,
          },
        });
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  });

  // Structured Extraction & Suggestions
  router.post('/projects/:projectId/extract', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = DiscoveryExtractRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid extraction request payload.',
        details: parsed.error.issues.map((i) => i.message),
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
      const result = await service.extractSuggestions(
        projectId,
        parsed.data,
        abortController.signal,
      );
      res.status(200).json(DiscoveryExtractResponseSchema.parse(result));
    } catch (error) {
      if (!res.writableEnded) {
        handleRouteError(res, error);
      }
    } finally {
      res.off('close', onClose);
    }
  });

  router.post('/projects/:projectId/suggestions/:suggestionId/accept', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const suggestionId = validateIdParam(req, res, 'suggestionId');
    if (!projectId || !suggestionId) {
      return;
    }

    const parsed = AcceptDiscoverySuggestionRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid suggestion acceptance payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    try {
      const project = await service.acceptSuggestion(projectId, suggestionId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.post('/projects/:projectId/suggestions/:suggestionId/dismiss', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    const suggestionId = validateIdParam(req, res, 'suggestionId');
    if (!projectId || !suggestionId) {
      return;
    }

    try {
      const project = await service.dismissSuggestion(projectId, suggestionId);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Validation, Approval, Versioning, and M4 Handoff
  router.post('/projects/:projectId/validate', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = ValidateDiscoveryGoalRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid validation request payload.',
        details: parsed.error.issues.map((i) => i.message),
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
      const project = await service.validateGoal(projectId, parsed.data, abortController.signal);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      if (!res.writableEnded) {
        handleRouteError(res, error);
      }
    } finally {
      res.off('close', onClose);
    }
  });

  router.post('/projects/:projectId/approve', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    const parsed = ApproveDiscoveryGoalRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendApiError(res, 400, {
        code: 'invalid_request',
        message: 'Invalid goal approval payload.',
        details: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    try {
      const project = await service.approveGoal(projectId, parsed.data);
      res.status(200).json(DiscoveryProjectResponseSchema.parse({ project }));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/projects/:projectId/versions', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    try {
      const versions = await service.listVersions(projectId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(
        DiscoveryGoalVersionsResponseSchema.parse({ projectId, versions }),
      );
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  router.get('/projects/:projectId/handoff', async (req, res) => {
    const projectId = validateIdParam(req, res, 'projectId');
    if (!projectId) {
      return;
    }

    try {
      const handoff = await service.getM4Handoff(projectId);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(M4DiscoveryHandoffSchema.parse(handoff));
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  return router;
}
