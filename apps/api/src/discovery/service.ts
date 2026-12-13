import type { ApiEnv } from '@ois/config';
import type {
  AcceptDiscoverySuggestionRequest,
  ApproveDiscoveryGoalRequest,
  ChiefAiSseEvent,
  CreateAssumptionRequest,
  CreateDiscoveryProjectRequest,
  CreateRiskRequest,
  CreateStakeholderRequest,
  CreateSuccessMetricRequest,
  DiscoveryAssistStreamRequest,
  DiscoveryExtractRequest,
  DiscoveryExtractResponse,
  DiscoveryGoalVersion,
  DiscoveryProjectDetail,
  DiscoveryProjectSummary,
  M4DiscoveryHandoff,
  UpdateAssumptionRequest,
  UpdateDiscoveryGoalRequest,
  UpdateDiscoveryProjectRequest,
  UpdateRiskRequest,
  UpdateStakeholderRequest,
  UpdateSuccessMetricRequest,
  ValidateDiscoveryGoalRequest,
} from '@ois/contracts';
import {
  AiGatewayError,
  createAiGateway,
  createBuiltInAiProviderRegistry,
  type AiGateway,
  type AiProviderRegistry,
} from '../ai-gateway/index.ts';
import type { AiSettingsService } from '../ai-settings/service.ts';
import {
  isPrismaDatabaseConnectivityError,
  isPrismaSchemaMissingError,
} from '../chief-ai/repository.ts';
import type { ChiefAiService } from '../chief-ai/service.ts';
import { ensureChiefAiSchema } from '../db/ensureChiefAiSchema.ts';
import { getPrismaClient } from '../db/prisma.ts';
import { redactSecrets } from '../security/secretBox.ts';
import {
  buildDiscoveryChiefAiSystemPrompt,
  extractDiscoverySuggestions,
} from './aiExtraction.ts';
import { buildM4HandoffFromProject } from './progress.ts';
import {
  createPrismaDiscoveryRepository,
  type DiscoveryRepository,
} from './repository.ts';
import {
  evaluateBusinessGoalRules,
  runValidationWithOptionalAi,
} from './validation.ts';

export class DiscoveryServiceError extends Error {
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
    cause?: unknown;
  }) {
    super(params.message, params.cause !== undefined ? { cause: params.cause } : undefined);
    this.name = 'DiscoveryServiceError';
    this.code = params.code;
    this.statusCode = params.statusCode;
    this.retryable = params.retryable ?? false;
    this.details = params.details;
  }
}

export interface CreateDiscoveryServiceOptions {
  env: ApiEnv;
  aiSettingsService: AiSettingsService;
  chiefAiService: ChiefAiService;
  registry?: AiProviderRegistry;
  gateway?: AiGateway;
  repository?: DiscoveryRepository | null;
  resolveRepository?: () => Promise<DiscoveryRepository>;
}

export interface DiscoveryService {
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
    signal?: AbortSignal,
  ): Promise<AsyncIterable<ChiefAiSseEvent>>;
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

export function createDiscoveryService(options: CreateDiscoveryServiceOptions): DiscoveryService {
  const registry = options.registry ?? createBuiltInAiProviderRegistry();

  const requireRepository = async (): Promise<DiscoveryRepository> => {
    if (options.resolveRepository) {
      return options.resolveRepository();
    }

    if (options.repository !== undefined) {
      if (options.repository === null) {
        throw new DiscoveryServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL database is not configured or reachable. Discovery persistence is unavailable in this environment.',
          statusCode: 503,
          retryable: true,
        });
      }
      return options.repository;
    }

    const databaseUrl = options.env.DATABASE_URL?.trim();
    const prisma = getPrismaClient(databaseUrl);
    if (!prisma || !databaseUrl) {
      throw new DiscoveryServiceError({
        code: 'database_unavailable',
        message:
          'DATABASE_URL is not configured. Connect PostgreSQL to create and persist Discovery projects.',
        statusCode: 503,
        retryable: true,
      });
    }

    await ensureChiefAiSchema(prisma, databaseUrl);
    return createPrismaDiscoveryRepository(prisma);
  };

  const withRepository = async <T>(
    operation: (repo: DiscoveryRepository) => Promise<T>,
  ): Promise<T> => {
    try {
      const repo = await requireRepository();
      return await operation(repo);
    } catch (error) {
      if (error instanceof DiscoveryServiceError) {
        throw error;
      }
      if (isPrismaSchemaMissingError(error)) {
        throw new DiscoveryServiceError({
          code: 'database_schema_missing',
          message:
            'Discovery database tables are not initialized. Run Prisma migrations and retry.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      if (isPrismaDatabaseConnectivityError(error)) {
        throw new DiscoveryServiceError({
          code: 'database_unavailable',
          message:
            'PostgreSQL is configured but currently unreachable. Discovery changes cannot persist.',
          statusCode: 503,
          retryable: true,
          cause: error,
        });
      }
      throw error;
    }
  };

  const resolveOptionalGateway = async (): Promise<AiGateway | null> => {
    if (options.gateway) {
      return options.gateway;
    }
    try {
      const resolvedEnv = await options.aiSettingsService.resolveRuntimeAiEnvironment();
      if (resolvedEnv.configurationError) {
        return null;
      }
      return createAiGateway({ env: resolvedEnv.env, registry });
    } catch {
      return null;
    }
  };

  const requireGateway = async (): Promise<AiGateway> => {
    if (options.gateway) {
      return options.gateway;
    }
    const resolvedEnv = await options.aiSettingsService.resolveRuntimeAiEnvironment();
    if (resolvedEnv.configurationError) {
      throw new DiscoveryServiceError({
        code: resolvedEnv.configurationError.code,
        message: redactSecrets(resolvedEnv.configurationError.message),
        statusCode: resolvedEnv.configurationError.statusCode,
        retryable: resolvedEnv.configurationError.retryable,
        cause: resolvedEnv.configurationError,
      });
    }
    return createAiGateway({ env: resolvedEnv.env, registry });
  };

  const requireFound = <T>(value: T | null, label = 'Discovery project'): T => {
    if (value === null) {
      throw new DiscoveryServiceError({
        code: 'not_found',
        message: `${label} was not found.`,
        statusCode: 404,
      });
    }
    return value;
  };

  const assertNotArchived = (project: DiscoveryProjectDetail): void => {
    if (project.status === 'archived') {
      throw new DiscoveryServiceError({
        code: 'invalid_state',
        message: 'Archived discovery projects are read-only. Restore the project before editing.',
        statusCode: 409,
      });
    }
  };

  return {
    async listProjects(includeArchived = false): Promise<DiscoveryProjectSummary[]> {
      return withRepository((repo) => repo.listProjects(includeArchived));
    },

    async createProject(input: CreateDiscoveryProjectRequest): Promise<DiscoveryProjectDetail> {
      return withRepository((repo) => repo.createProject(input));
    },

    async getProject(projectId: string): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => requireFound(await repo.getProject(projectId)));
    },

    async updateProject(
      projectId: string,
      input: UpdateDiscoveryProjectRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) =>
        requireFound(await repo.updateProject(projectId, input)),
      );
    },

    async archiveProject(projectId: string): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) =>
        requireFound(await repo.archiveProject(projectId)),
      );
    },

    async deleteProject(projectId: string): Promise<void> {
      const outcome = await withRepository((repo) => repo.deleteProject(projectId));
      if (outcome === 'not_found') {
        throw new DiscoveryServiceError({
          code: 'not_found',
          message: `Discovery project "${projectId}" was not found.`,
          statusCode: 404,
        });
      }
      if (outcome === 'has_validated_versions') {
        throw new DiscoveryServiceError({
          code: 'invalid_state',
          message:
            'Projects with validated Business Goal versions must be archived before permanent deletion.',
          statusCode: 409,
        });
      }
    },

    async updateGoal(
      projectId: string,
      input: UpdateDiscoveryGoalRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.updateGoal(projectId, input));
      });
    },

    async addStakeholder(
      projectId: string,
      input: CreateStakeholderRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.addStakeholder(projectId, input));
      });
    },

    async updateStakeholder(
      projectId: string,
      stakeholderId: string,
      input: UpdateStakeholderRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(
          await repo.updateStakeholder(projectId, stakeholderId, input),
          'Stakeholder',
        );
      });
    },

    async deleteStakeholder(
      projectId: string,
      stakeholderId: string,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.deleteStakeholder(projectId, stakeholderId), 'Stakeholder');
      });
    },

    async addSuccessMetric(
      projectId: string,
      input: CreateSuccessMetricRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.addSuccessMetric(projectId, input));
      });
    },

    async updateSuccessMetric(
      projectId: string,
      metricId: string,
      input: UpdateSuccessMetricRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(
          await repo.updateSuccessMetric(projectId, metricId, input),
          'Success metric',
        );
      });
    },

    async deleteSuccessMetric(
      projectId: string,
      metricId: string,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(
          await repo.deleteSuccessMetric(projectId, metricId),
          'Success metric',
        );
      });
    },

    async addAssumption(
      projectId: string,
      input: CreateAssumptionRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.addAssumption(projectId, input));
      });
    },

    async updateAssumption(
      projectId: string,
      assumptionId: string,
      input: UpdateAssumptionRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(
          await repo.updateAssumption(projectId, assumptionId, input),
          'Assumption',
        );
      });
    },

    async deleteAssumption(
      projectId: string,
      assumptionId: string,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.deleteAssumption(projectId, assumptionId), 'Assumption');
      });
    },

    async addRisk(projectId: string, input: CreateRiskRequest): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.addRisk(projectId, input));
      });
    },

    async updateRisk(
      projectId: string,
      riskId: string,
      input: UpdateRiskRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.updateRisk(projectId, riskId, input), 'Risk');
      });
    },

    async deleteRisk(projectId: string, riskId: string): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);
        return requireFound(await repo.deleteRisk(projectId, riskId), 'Risk');
      });
    },

    async assistStream(
      projectId: string,
      input: DiscoveryAssistStreamRequest,
      signal?: AbortSignal,
    ): Promise<AsyncIterable<ChiefAiSseEvent>> {
      const project = await withRepository(async (repo) =>
        requireFound(await repo.getProject(projectId)),
      );
      if (!project.conversationId) {
        throw new DiscoveryServiceError({
          code: 'invalid_state',
          message: 'This discovery project has no associated Chief AI conversation.',
          statusCode: 409,
        });
      }

      const systemPrompt = buildDiscoveryChiefAiSystemPrompt(project, input.activeSection);
      return options.chiefAiService.streamMessage(
        project.conversationId,
        input.content,
        signal,
        systemPrompt,
      );
    },

    async extractSuggestions(
      projectId: string,
      input: DiscoveryExtractRequest,
      signal?: AbortSignal,
    ): Promise<DiscoveryExtractResponse> {
      const project = await withRepository(async (repo) =>
        requireFound(await repo.getProject(projectId)),
      );
      assertNotArchived(project);

      const gateway = await requireGateway();

      try {
        const extracted = await extractDiscoverySuggestions({
          project,
          sourceText: input.sourceText,
          focusSection: input.focusSection,
          gateway,
          signal,
        });

        const updatedProject =
          extracted.candidates.length > 0
            ? await withRepository(async (repo) =>
                requireFound(await repo.addAiSuggestions(projectId, extracted.candidates)),
              )
            : project;

        return {
          project: updatedProject,
          suggestionsAdded: extracted.candidates.length,
          provider: extracted.provider,
          model: extracted.model,
        };
      } catch (error) {
        if (error instanceof DiscoveryServiceError) {
          throw error;
        }
        if (error instanceof AiGatewayError) {
          throw new DiscoveryServiceError({
            code: error.code,
            message: redactSecrets(error.message),
            statusCode: error.statusCode,
            retryable: error.retryable,
            cause: error,
          });
        }
        throw new DiscoveryServiceError({
          code: 'provider_error',
          message:
            error instanceof Error
              ? redactSecrets(error.message)
              : 'Unable to extract structured Discovery suggestions.',
          statusCode: 502,
          cause: error,
        });
      }
    },

    async acceptSuggestion(
      projectId: string,
      suggestionId: string,
      input: AcceptDiscoverySuggestionRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const existing = requireFound(await repo.getProject(projectId));
        assertNotArchived(existing);

        const result = await repo.acceptSuggestion({
          projectId,
          suggestionId,
          proposedData: input.proposedData,
          certainty: input.certainty,
        });

        if (result === 'not_found') {
          throw new DiscoveryServiceError({
            code: 'not_found',
            message: `AI suggestion "${suggestionId}" was not found.`,
            statusCode: 404,
          });
        }
        if (result === 'already_resolved') {
          throw new DiscoveryServiceError({
            code: 'invalid_state',
            message: 'This AI suggestion has already been accepted or dismissed.',
            statusCode: 409,
          });
        }
        return result;
      });
    },

    async dismissSuggestion(
      projectId: string,
      suggestionId: string,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const result = await repo.dismissSuggestion(projectId, suggestionId);
        if (result === 'not_found') {
          throw new DiscoveryServiceError({
            code: 'not_found',
            message: `AI suggestion "${suggestionId}" was not found.`,
            statusCode: 404,
          });
        }
        if (result === 'already_resolved') {
          throw new DiscoveryServiceError({
            code: 'invalid_state',
            message: 'This AI suggestion has already been accepted or dismissed.',
            statusCode: 409,
          });
        }
        return result;
      });
    },

    async validateGoal(
      projectId: string,
      input: ValidateDiscoveryGoalRequest,
      signal?: AbortSignal,
    ): Promise<DiscoveryProjectDetail> {
      const project = await withRepository(async (repo) =>
        requireFound(await repo.getProject(projectId)),
      );
      assertNotArchived(project);

      const gateway = input.aiAssisted ? await resolveOptionalGateway() : null;
      const evaluation = await runValidationWithOptionalAi({
        goal: project.businessGoal,
        aiAssisted: input.aiAssisted,
        gateway,
        signal,
      });

      return withRepository(async (repo) =>
        requireFound(await repo.saveValidationReport(projectId, evaluation)),
      );
    },

    async approveGoal(
      projectId: string,
      input: ApproveDiscoveryGoalRequest,
    ): Promise<DiscoveryProjectDetail> {
      return withRepository(async (repo) => {
        const project = requireFound(await repo.getProject(projectId));
        assertNotArchived(project);

        const evaluation = evaluateBusinessGoalRules(project.businessGoal);
        const blockingIssues = [
          ...evaluation.missingInformation.filter((i) => i.severity === 'blocking'),
          ...evaluation.conflictingInformation.filter((i) => i.severity === 'blocking'),
        ];

        if (blockingIssues.length > 0) {
          throw new DiscoveryServiceError({
            code: 'validation_failed',
            message:
              'Business Goal cannot be approved until all blocking validation gaps and inconsistencies are resolved.',
            statusCode: 409,
            details: blockingIssues.map((issue) => issue.message),
          });
        }

        return requireFound(await repo.approveGoal(projectId, input));
      });
    },

    async listVersions(projectId: string): Promise<DiscoveryGoalVersion[]> {
      return withRepository(async (repo) =>
        requireFound(await repo.listGoalVersions(projectId)),
      );
    },

    async getM4Handoff(projectId: string): Promise<M4DiscoveryHandoff> {
      const project = await withRepository(async (repo) =>
        requireFound(await repo.getProject(projectId)),
      );

      const handoff = buildM4HandoffFromProject(project);
      if (!handoff) {
        throw new DiscoveryServiceError({
          code: 'goal_not_validated',
          message:
            'No validated Business Goal version exists for this project yet. Validate and approve the Business Goal before handing off to M4.',
          statusCode: 409,
        });
      }

      return handoff;
    },
  };
}
