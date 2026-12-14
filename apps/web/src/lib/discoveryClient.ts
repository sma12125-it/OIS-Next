import {
  ChiefAiApiErrorResponseSchema,
  DeleteDiscoveryProjectResponseSchema,
  DiscoveryExtractResponseSchema,
  DiscoveryGoalVersionsResponseSchema,
  DiscoveryProjectListResponseSchema,
  DiscoveryProjectResponseSchema,
  M4DiscoveryHandoffSchema,
  type AcceptDiscoverySuggestionRequest,
  type ApproveDiscoveryGoalRequest,
  type ChiefAiSseEvent,
  type CreateAssumptionRequest,
  type CreateDiscoveryProjectRequest,
  type CreateRiskRequest,
  type CreateStakeholderRequest,
  type CreateSuccessMetricRequest,
  type DiscoveryAssistStreamRequest,
  type DiscoveryExtractRequest,
  type DiscoveryExtractResponse,
  type DiscoveryGoalVersion,
  type DiscoveryProjectDetail,
  type DiscoveryProjectSummary,
  type M4DiscoveryHandoff,
  type UpdateAssumptionRequest,
  type UpdateDiscoveryGoalRequest,
  type UpdateDiscoveryProjectRequest,
  type UpdateRiskRequest,
  type UpdateStakeholderRequest,
  type UpdateSuccessMetricRequest,
  type ValidateDiscoveryGoalRequest,
} from '@ois/contracts';
import { resolveApiUrl } from './apiConfig.ts';
import { createSseEventParser } from './chiefAiClient.ts';

export class DiscoveryClientError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly retryable: boolean;
  readonly details?: string[];

  constructor(params: {
    code: string;
    message: string;
    statusCode: number;
    retryable?: boolean;
    details?: string[];
  }) {
    super(params.message);
    this.name = 'DiscoveryClientError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
    this.details = params.details;
  }
}

export interface DiscoveryClient {
  listProjects(includeArchived?: boolean): Promise<DiscoveryProjectSummary[]>;
  createProject(input: CreateDiscoveryProjectRequest): Promise<DiscoveryProjectDetail>;
  getProject(projectId: string): Promise<DiscoveryProjectDetail>;
  updateProject(
    projectId: string,
    input: UpdateDiscoveryProjectRequest,
  ): Promise<DiscoveryProjectDetail>;
  archiveProject(projectId: string): Promise<DiscoveryProjectDetail>;
  deleteProject(projectId: string): Promise<void>;
  updateGoal(
    projectId: string,
    input: UpdateDiscoveryGoalRequest,
  ): Promise<DiscoveryProjectDetail>;
  addStakeholder(
    projectId: string,
    input: CreateStakeholderRequest,
  ): Promise<DiscoveryProjectDetail>;
  updateStakeholder(
    projectId: string,
    stakeholderId: string,
    input: UpdateStakeholderRequest,
  ): Promise<DiscoveryProjectDetail>;
  deleteStakeholder(projectId: string, stakeholderId: string): Promise<DiscoveryProjectDetail>;
  addSuccessMetric(
    projectId: string,
    input: CreateSuccessMetricRequest,
  ): Promise<DiscoveryProjectDetail>;
  updateSuccessMetric(
    projectId: string,
    metricId: string,
    input: UpdateSuccessMetricRequest,
  ): Promise<DiscoveryProjectDetail>;
  deleteSuccessMetric(projectId: string, metricId: string): Promise<DiscoveryProjectDetail>;
  addAssumption(
    projectId: string,
    input: CreateAssumptionRequest,
  ): Promise<DiscoveryProjectDetail>;
  updateAssumption(
    projectId: string,
    assumptionId: string,
    input: UpdateAssumptionRequest,
  ): Promise<DiscoveryProjectDetail>;
  deleteAssumption(projectId: string, assumptionId: string): Promise<DiscoveryProjectDetail>;
  addRisk(projectId: string, input: CreateRiskRequest): Promise<DiscoveryProjectDetail>;
  updateRisk(
    projectId: string,
    riskId: string,
    input: UpdateRiskRequest,
  ): Promise<DiscoveryProjectDetail>;
  deleteRisk(projectId: string, riskId: string): Promise<DiscoveryProjectDetail>;
  assistStream(
    projectId: string,
    input: DiscoveryAssistStreamRequest,
    onEvent: (event: ChiefAiSseEvent) => void,
    signal?: AbortSignal,
  ): Promise<void>;
  extractSuggestions(
    projectId: string,
    input: DiscoveryExtractRequest,
    signal?: AbortSignal,
  ): Promise<DiscoveryExtractResponse>;
  acceptSuggestion(
    projectId: string,
    suggestionId: string,
    input: AcceptDiscoverySuggestionRequest,
  ): Promise<DiscoveryProjectDetail>;
  dismissSuggestion(projectId: string, suggestionId: string): Promise<DiscoveryProjectDetail>;
  validateGoal(
    projectId: string,
    input: ValidateDiscoveryGoalRequest,
    signal?: AbortSignal,
  ): Promise<DiscoveryProjectDetail>;
  approveGoal(
    projectId: string,
    input: ApproveDiscoveryGoalRequest,
  ): Promise<DiscoveryProjectDetail>;
  listVersions(projectId: string): Promise<DiscoveryGoalVersion[]>;
  getM4Handoff(projectId: string): Promise<M4DiscoveryHandoff>;
}

async function parseErrorResponse(response: Response): Promise<DiscoveryClientError> {
  try {
    const body: unknown = await response.json();
    const parsed = ChiefAiApiErrorResponseSchema.safeParse(body);
    if (parsed.success) {
      return new DiscoveryClientError({
        code: parsed.data.code,
        message: parsed.data.message,
        statusCode: response.status,
        retryable: parsed.data.retryable ?? response.status >= 500,
        details: parsed.data.details,
      });
    }
  } catch {
    // Fallback below
  }

  return new DiscoveryClientError({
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
    throw new DiscoveryClientError({
      code: 'invalid_response',
      message: `Expected JSON response from ${url}.`,
      statusCode: response.status,
      retryable: true,
    });
  }

  const body: unknown = await response.json();
  return parse(body);
}

export function createDiscoveryHttpClient(
  basePath = resolveApiUrl('/api/v1/discovery'),
): DiscoveryClient {
  const projectPath = (projectId: string) =>
    `${basePath}/projects/${encodeURIComponent(projectId)}`;

  return {
    listProjects(includeArchived = false) {
      const qs = includeArchived ? '?includeArchived=true' : '';
      return requestJson(`${basePath}/projects${qs}`, { method: 'GET' }, (body) =>
        DiscoveryProjectListResponseSchema.parse(body).projects,
      );
    },

    createProject(input) {
      return requestJson(
        `${basePath}/projects`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    getProject(projectId) {
      return requestJson(projectPath(projectId), { method: 'GET' }, (body) =>
        DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    updateProject(projectId, input) {
      return requestJson(
        projectPath(projectId),
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    archiveProject(projectId) {
      return requestJson(
        `${projectPath(projectId)}/archive`,
        { method: 'POST', body: JSON.stringify({}) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    async deleteProject(projectId) {
      await requestJson(projectPath(projectId), { method: 'DELETE' }, (body) =>
        DeleteDiscoveryProjectResponseSchema.parse(body),
      );
    },

    updateGoal(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/goal`,
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    addStakeholder(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/stakeholders`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    updateStakeholder(projectId, stakeholderId, input) {
      return requestJson(
        `${projectPath(projectId)}/stakeholders/${encodeURIComponent(stakeholderId)}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    deleteStakeholder(projectId, stakeholderId) {
      return requestJson(
        `${projectPath(projectId)}/stakeholders/${encodeURIComponent(stakeholderId)}`,
        { method: 'DELETE' },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    addSuccessMetric(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/metrics`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    updateSuccessMetric(projectId, metricId, input) {
      return requestJson(
        `${projectPath(projectId)}/metrics/${encodeURIComponent(metricId)}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    deleteSuccessMetric(projectId, metricId) {
      return requestJson(
        `${projectPath(projectId)}/metrics/${encodeURIComponent(metricId)}`,
        { method: 'DELETE' },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    addAssumption(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/assumptions`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    updateAssumption(projectId, assumptionId, input) {
      return requestJson(
        `${projectPath(projectId)}/assumptions/${encodeURIComponent(assumptionId)}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    deleteAssumption(projectId, assumptionId) {
      return requestJson(
        `${projectPath(projectId)}/assumptions/${encodeURIComponent(assumptionId)}`,
        { method: 'DELETE' },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    addRisk(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/risks`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    updateRisk(projectId, riskId, input) {
      return requestJson(
        `${projectPath(projectId)}/risks/${encodeURIComponent(riskId)}`,
        { method: 'PATCH', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    deleteRisk(projectId, riskId) {
      return requestJson(
        `${projectPath(projectId)}/risks/${encodeURIComponent(riskId)}`,
        { method: 'DELETE' },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    async assistStream(projectId, input, onEvent, signal) {
      const response = await fetch(`${projectPath(projectId)}/assist/stream`, {
        method: 'POST',
        headers: {
          Accept: 'text/event-stream',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
        signal,
        cache: 'no-store',
      });

      if (!response.ok) {
        throw await parseErrorResponse(response);
      }

      if (!response.body) {
        throw new DiscoveryClientError({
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
    },

    extractSuggestions(projectId, input, signal) {
      return requestJson(
        `${projectPath(projectId)}/extract`,
        { method: 'POST', body: JSON.stringify(input), signal },
        (body) => DiscoveryExtractResponseSchema.parse(body),
      );
    },

    acceptSuggestion(projectId, suggestionId, input) {
      return requestJson(
        `${projectPath(projectId)}/suggestions/${encodeURIComponent(suggestionId)}/accept`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    dismissSuggestion(projectId, suggestionId) {
      return requestJson(
        `${projectPath(projectId)}/suggestions/${encodeURIComponent(suggestionId)}/dismiss`,
        { method: 'POST', body: JSON.stringify({}) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    validateGoal(projectId, input, signal) {
      return requestJson(
        `${projectPath(projectId)}/validate`,
        { method: 'POST', body: JSON.stringify(input), signal },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    approveGoal(projectId, input) {
      return requestJson(
        `${projectPath(projectId)}/approve`,
        { method: 'POST', body: JSON.stringify(input) },
        (body) => DiscoveryProjectResponseSchema.parse(body).project,
      );
    },

    listVersions(projectId) {
      return requestJson(
        `${projectPath(projectId)}/versions`,
        { method: 'GET' },
        (body) => DiscoveryGoalVersionsResponseSchema.parse(body).versions,
      );
    },

    getM4Handoff(projectId) {
      return requestJson(
        `${projectPath(projectId)}/handoff`,
        { method: 'GET' },
        (body) => M4DiscoveryHandoffSchema.parse(body),
      );
    },
  };
}

export const defaultDiscoveryClient: DiscoveryClient = createDiscoveryHttpClient();
