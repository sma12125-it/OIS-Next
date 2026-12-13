import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  ApproveDiscoveryGoalRequest,
  BusinessGoalPriority,
  BusinessGoalStatus,
  ChiefAiConversationDetail,
  CreateAssumptionRequest,
  CreateDiscoveryProjectRequest,
  CreateRiskRequest,
  CreateStakeholderRequest,
  CreateSuccessMetricRequest,
  DiscoveryAiSuggestion,
  DiscoveryAiSuggestionStatus,
  DiscoveryAiSuggestionTarget,
  DiscoveryAssumption,
  DiscoveryBusinessGoal,
  DiscoveryConstraintItem,
  DiscoveryGoalFieldKey,
  DiscoveryGoalVersion,
  DiscoveryGoalVersionSnapshot,
  DiscoveryImpactLevel,
  DiscoveryItemCertainty,
  DiscoveryItemOrigin,
  DiscoveryOutcomeItem,
  DiscoveryProjectDetail,
  DiscoveryProjectStatus,
  DiscoveryProjectSummary,
  DiscoveryRisk,
  DiscoveryRiskKind,
  DiscoveryStakeholder,
  DiscoverySuccessMetric,
  DiscoveryValidationCheck,
  DiscoveryValidationIssue,
  DiscoveryValidationReport,
  DiscoveryValidationStatus,
  UpdateAssumptionRequest,
  UpdateDiscoveryGoalRequest,
  UpdateDiscoveryProjectRequest,
  UpdateRiskRequest,
  UpdateStakeholderRequest,
  UpdateSuccessMetricRequest,
} from '@ois/contracts';
import type { DiscoverySuggestionCandidate } from './aiExtraction.ts';
import { buildGoalVersionSnapshot, computeDiscoveryProgress } from './progress.ts';
import type { FullValidationEvaluation } from './validation.ts';

export interface DiscoveryRepository {
  listProjects(includeArchived?: boolean): Promise<DiscoveryProjectSummary[]>;
  createProject(input: CreateDiscoveryProjectRequest): Promise<DiscoveryProjectDetail>;
  getProject(projectId: string): Promise<DiscoveryProjectDetail | null>;
  updateProject(
    projectId: string,
    input: UpdateDiscoveryProjectRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  archiveProject(projectId: string): Promise<DiscoveryProjectDetail | null>;
  deleteProject(projectId: string): Promise<'deleted' | 'not_found' | 'has_validated_versions'>;
  updateGoal(
    projectId: string,
    input: UpdateDiscoveryGoalRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  addStakeholder(
    projectId: string,
    input: CreateStakeholderRequest,
    origin?: DiscoveryItemOrigin,
  ): Promise<DiscoveryProjectDetail | null>;
  updateStakeholder(
    projectId: string,
    stakeholderId: string,
    input: UpdateStakeholderRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  deleteStakeholder(projectId: string, stakeholderId: string): Promise<DiscoveryProjectDetail | null>;
  addSuccessMetric(
    projectId: string,
    input: CreateSuccessMetricRequest,
    origin?: DiscoveryItemOrigin,
  ): Promise<DiscoveryProjectDetail | null>;
  updateSuccessMetric(
    projectId: string,
    metricId: string,
    input: UpdateSuccessMetricRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  deleteSuccessMetric(projectId: string, metricId: string): Promise<DiscoveryProjectDetail | null>;
  addAssumption(
    projectId: string,
    input: CreateAssumptionRequest,
    origin?: DiscoveryItemOrigin,
  ): Promise<DiscoveryProjectDetail | null>;
  updateAssumption(
    projectId: string,
    assumptionId: string,
    input: UpdateAssumptionRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  deleteAssumption(projectId: string, assumptionId: string): Promise<DiscoveryProjectDetail | null>;
  addRisk(
    projectId: string,
    input: CreateRiskRequest,
    origin?: DiscoveryItemOrigin,
  ): Promise<DiscoveryProjectDetail | null>;
  updateRisk(
    projectId: string,
    riskId: string,
    input: UpdateRiskRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  deleteRisk(projectId: string, riskId: string): Promise<DiscoveryProjectDetail | null>;
  saveValidationReport(
    projectId: string,
    evaluation: FullValidationEvaluation,
  ): Promise<DiscoveryProjectDetail | null>;
  approveGoal(
    projectId: string,
    input: ApproveDiscoveryGoalRequest,
  ): Promise<DiscoveryProjectDetail | null>;
  listGoalVersions(projectId: string): Promise<DiscoveryGoalVersion[] | null>;
  addAiSuggestions(
    projectId: string,
    candidates: DiscoverySuggestionCandidate[],
  ): Promise<DiscoveryProjectDetail | null>;
  acceptSuggestion(params: {
    projectId: string;
    suggestionId: string;
    proposedData?: Record<string, unknown>;
    certainty?: 'confirmed_fact' | 'assumption';
  }): Promise<DiscoveryProjectDetail | 'not_found' | 'already_resolved'>;
  dismissSuggestion(
    projectId: string,
    suggestionId: string,
  ): Promise<DiscoveryProjectDetail | 'not_found' | 'already_resolved'>;
}

function parseJsonArray<T>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw as T[]) : [];
}

function mapBusinessGoal(record: {
  id: string;
  projectId: string;
  version: number;
  status: string;
  priority: string;
  title: string;
  businessContext: string;
  problemStatement: string;
  currentState: string;
  desiredFutureState: string;
  businessValue: string;
  expectedOutcomesJson: unknown;
  constraintsJson: unknown;
  approvedAt: Date | null;
  approvedBy: string | null;
  approvalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  stakeholders: Array<{
    id: string;
    goalId: string;
    name: string;
    role: string;
    influenceLevel: string;
    interestLevel: string;
    needs: string;
    concerns: string;
    origin: string;
    certainty: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  successMetrics: Array<{
    id: string;
    goalId: string;
    name: string;
    baseline: string;
    target: string;
    unit: string;
    timeframe: string;
    measurementMethod: string;
    origin: string;
    certainty: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  assumptions: Array<{
    id: string;
    goalId: string;
    statement: string;
    category: string;
    impactIfWrong: string;
    validated: boolean;
    origin: string;
    certainty: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  risks: Array<{
    id: string;
    goalId: string;
    kind: string;
    title: string;
    description: string;
    severity: string;
    likelihood: string;
    mitigation: string;
    dependencyOwner: string;
    origin: string;
    certainty: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
}): DiscoveryBusinessGoal {
  return {
    id: record.id,
    projectId: record.projectId,
    version: record.version,
    status: record.status as BusinessGoalStatus,
    priority: record.priority as BusinessGoalPriority,
    title: record.title,
    businessContext: record.businessContext,
    problemStatement: record.problemStatement,
    currentState: record.currentState,
    desiredFutureState: record.desiredFutureState,
    businessValue: record.businessValue,
    expectedOutcomes: parseJsonArray<DiscoveryOutcomeItem>(record.expectedOutcomesJson),
    constraints: parseJsonArray<DiscoveryConstraintItem>(record.constraintsJson),
    stakeholders: record.stakeholders.map((s) => ({
      id: s.id,
      goalId: s.goalId,
      name: s.name,
      role: s.role,
      influenceLevel: s.influenceLevel as DiscoveryImpactLevel,
      interestLevel: s.interestLevel as DiscoveryImpactLevel,
      needs: s.needs,
      concerns: s.concerns,
      origin: s.origin as DiscoveryItemOrigin,
      certainty: s.certainty as DiscoveryItemCertainty,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
    successMetrics: record.successMetrics.map((m) => ({
      id: m.id,
      goalId: m.goalId,
      name: m.name,
      baseline: m.baseline,
      target: m.target,
      unit: m.unit,
      timeframe: m.timeframe,
      measurementMethod: m.measurementMethod,
      origin: m.origin as DiscoveryItemOrigin,
      certainty: m.certainty as DiscoveryItemCertainty,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    })),
    assumptions: record.assumptions.map((a) => ({
      id: a.id,
      goalId: a.goalId,
      statement: a.statement,
      category: a.category,
      impactIfWrong: a.impactIfWrong,
      validated: a.validated,
      origin: a.origin as DiscoveryItemOrigin,
      certainty: a.certainty as DiscoveryItemCertainty,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
    risks: record.risks.map((r) => ({
      id: r.id,
      goalId: r.goalId,
      kind: r.kind as DiscoveryRiskKind,
      title: r.title,
      description: r.description,
      severity: r.severity as DiscoveryImpactLevel,
      likelihood: r.likelihood as DiscoveryImpactLevel,
      mitigation: r.mitigation,
      dependencyOwner: r.dependencyOwner,
      origin: r.origin as DiscoveryItemOrigin,
      certainty: r.certainty as DiscoveryItemCertainty,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })),
    approvedAt: record.approvedAt ? record.approvedAt.toISOString() : null,
    approvedBy: record.approvedBy,
    approvalNotes: record.approvalNotes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function mapValidationReport(record: {
  id: string;
  projectId: string;
  goalId: string;
  goalVersion: number;
  status: string;
  aiAssisted: boolean;
  provider: string | null;
  model: string | null;
  checksJson: unknown;
  missingJson: unknown;
  conflictsJson: unknown;
  suggestionsJson: unknown;
  questionsJson: unknown;
  createdAt: Date;
}): DiscoveryValidationReport {
  return {
    id: record.id,
    projectId: record.projectId,
    goalId: record.goalId,
    goalVersion: record.goalVersion,
    status: record.status as DiscoveryValidationStatus,
    aiAssisted: record.aiAssisted,
    provider: record.provider,
    model: record.model,
    checks: parseJsonArray<DiscoveryValidationCheck>(record.checksJson),
    missingInformation: parseJsonArray<DiscoveryValidationIssue>(record.missingJson),
    conflictingInformation: parseJsonArray<DiscoveryValidationIssue>(record.conflictsJson),
    improvementSuggestions: parseJsonArray<DiscoveryValidationIssue>(record.suggestionsJson),
    unresolvedQuestions: parseJsonArray<string>(record.questionsJson),
    createdAt: record.createdAt.toISOString(),
  };
}

function mapSuggestion(record: {
  id: string;
  projectId: string;
  targetType: string;
  fieldKey: string | null;
  summary: string;
  rationale: string;
  proposedJson: unknown;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): DiscoveryAiSuggestion {
  return {
    id: record.id,
    projectId: record.projectId,
    targetType: record.targetType as DiscoveryAiSuggestionTarget,
    fieldKey: (record.fieldKey as DiscoveryGoalFieldKey | null) ?? null,
    summary: record.summary,
    rationale: record.rationale,
    proposedData:
      record.proposedJson && typeof record.proposedJson === 'object'
        ? (record.proposedJson as Record<string, unknown>)
        : {},
    certainty: 'ai_suggestion',
    status: record.status as DiscoveryAiSuggestionStatus,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function mapGoalVersion(record: {
  id: string;
  projectId: string;
  goalId: string;
  version: number;
  status: string;
  changeSummary: string;
  snapshotJson: unknown;
  approvedAt: Date | null;
  createdAt: Date;
}): DiscoveryGoalVersion {
  return {
    id: record.id,
    projectId: record.projectId,
    goalId: record.goalId,
    version: record.version,
    status: record.status as BusinessGoalStatus,
    changeSummary: record.changeSummary,
    snapshot: record.snapshotJson as DiscoveryGoalVersionSnapshot,
    approvedAt: record.approvedAt ? record.approvedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

const FULL_PROJECT_INCLUDE = {
  conversation: {
    include: {
      messages: { orderBy: { sequence: 'asc' as const } },
    },
  },
  businessGoal: {
    include: {
      stakeholders: { orderBy: { createdAt: 'asc' as const } },
      successMetrics: { orderBy: { createdAt: 'asc' as const } },
      assumptions: { orderBy: { createdAt: 'asc' as const } },
      risks: { orderBy: { createdAt: 'asc' as const } },
    },
  },
  validations: {
    orderBy: { createdAt: 'desc' as const },
    take: 1,
  },
  suggestions: {
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' as const },
  },
  versions: {
    orderBy: { version: 'desc' as const },
  },
} satisfies Prisma.DiscoveryProjectInclude;

type FullProjectRow = Prisma.DiscoveryProjectGetPayload<{
  include: typeof FULL_PROJECT_INCLUDE;
}>;

function mapFullProject(record: FullProjectRow): DiscoveryProjectDetail {
  const goal = mapBusinessGoal(record.businessGoal!);
  const progress = computeDiscoveryProgress(goal);

  const conversation: ChiefAiConversationDetail | null = record.conversation
    ? {
        id: record.conversation.id,
        title: record.conversation.title,
        createdAt: record.conversation.createdAt.toISOString(),
        updatedAt: record.conversation.updatedAt.toISOString(),
        messages: record.conversation.messages.map((m) => ({
          id: m.id,
          conversationId: m.conversationId,
          sequence: m.sequence,
          role: m.role,
          content: m.content,
          status: m.status,
          provider: m.provider,
          model: m.model,
          errorCode: m.errorCode,
          errorMessage: m.errorMessage,
          createdAt: m.createdAt.toISOString(),
          updatedAt: m.updatedAt.toISOString(),
        })),
      }
    : null;

  return {
    id: record.id,
    title: record.title,
    summary: record.summary,
    status: record.status as DiscoveryProjectStatus,
    conversationId: record.conversationId,
    conversation,
    businessGoal: goal,
    progress,
    latestValidation: record.validations[0]
      ? mapValidationReport(record.validations[0])
      : null,
    pendingSuggestions: record.suggestions.map(mapSuggestion),
    versions: record.versions.map(mapGoalVersion),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    archivedAt: record.archivedAt ? record.archivedAt.toISOString() : null,
  };
}

/**
 * If a Business Goal is currently `validated`, any substantive modification creates a new
 * editable `draft` version (`version + 1`) while leaving earlier approved snapshots intact
 * inside `DiscoveryGoalVersion`.
 */
async function ensureEditableGoalVersion(
  tx: Prisma.TransactionClient,
  projectId: string,
): Promise<{ goalId: string; version: number; status: string } | null> {
  const goal = await tx.discoveryBusinessGoal.findUnique({
    where: { projectId },
    select: { id: true, version: true, status: true },
  });
  if (!goal) {
    return null;
  }

  if (goal.status === 'validated') {
    const nextVersion = goal.version + 1;
    await tx.discoveryBusinessGoal.update({
      where: { id: goal.id },
      data: {
        version: nextVersion,
        status: 'draft',
        approvedAt: null,
        approvedBy: null,
        approvalNotes: null,
      },
    });
    await tx.discoveryProject.update({
      where: { id: projectId },
      data: { status: 'active' },
    });
    return { goalId: goal.id, version: nextVersion, status: 'draft' };
  }

  return { goalId: goal.id, version: goal.version, status: goal.status };
}

export function createPrismaDiscoveryRepository(prisma: PrismaClient): DiscoveryRepository {
  const fetchFullProject = async (
    tx: PrismaClient | Prisma.TransactionClient,
    projectId: string,
  ): Promise<DiscoveryProjectDetail | null> => {
    const row = await tx.discoveryProject.findUnique({
      where: { id: projectId },
      include: FULL_PROJECT_INCLUDE,
    });
    if (!row || !row.businessGoal) {
      return null;
    }
    return mapFullProject(row);
  };

  return {
    async listProjects(includeArchived = false): Promise<DiscoveryProjectSummary[]> {
      const rows = await prisma.discoveryProject.findMany({
        where: includeArchived ? undefined : { status: { not: 'archived' } },
        orderBy: { updatedAt: 'desc' },
        include: {
          businessGoal: {
            include: {
              stakeholders: { orderBy: { createdAt: 'asc' } },
              successMetrics: { orderBy: { createdAt: 'asc' } },
              assumptions: { orderBy: { createdAt: 'asc' } },
              risks: { orderBy: { createdAt: 'asc' } },
            },
          },
          validations: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true },
          },
          _count: {
            select: {
              suggestions: { where: { status: 'pending' } },
            },
          },
        },
      });

      return rows
        .filter((row) => Boolean(row.businessGoal))
        .map((row) => {
          const goal = mapBusinessGoal(row.businessGoal!);
          const progress = computeDiscoveryProgress(goal);
          return {
            id: row.id,
            title: row.title,
            summary: row.summary,
            status: row.status as DiscoveryProjectStatus,
            conversationId: row.conversationId,
            goalTitle: goal.title || row.title,
            goalStatus: goal.status,
            goalVersion: goal.version,
            priority: goal.priority,
            progress,
            validationStatus: row.validations[0]
              ? (row.validations[0].status as DiscoveryValidationStatus)
              : null,
            pendingSuggestionCount: row._count.suggestions,
            createdAt: row.createdAt.toISOString(),
            updatedAt: row.updatedAt.toISOString(),
            archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
          };
        });
    },

    async createProject(input: CreateDiscoveryProjectRequest): Promise<DiscoveryProjectDetail> {
      const createdId = await prisma.$transaction(async (tx) => {
        const conversation = await tx.chiefAiConversation.create({
          data: {
            title: `Discovery: ${input.title.trim()}`,
          },
        });

        const project = await tx.discoveryProject.create({
          data: {
            title: input.title.trim(),
            summary: input.summary?.trim() ?? '',
            status: 'active',
            conversationId: conversation.id,
          },
        });

        await tx.discoveryBusinessGoal.create({
          data: {
            projectId: project.id,
            version: 1,
            status: 'draft',
            priority: input.priority ?? 'medium',
            title: input.title.trim(),
            businessContext: input.summary?.trim() ?? '',
            problemStatement: input.initialIdea?.trim() ?? '',
          },
        });

        return project.id;
      });

      const detail = await fetchFullProject(prisma, createdId);
      if (!detail) {
        throw new Error('Failed to load newly created discovery project.');
      }
      return detail;
    },

    async getProject(projectId: string): Promise<DiscoveryProjectDetail | null> {
      return fetchFullProject(prisma, projectId);
    },

    async updateProject(
      projectId: string,
      input: UpdateDiscoveryProjectRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.discoveryProject.findUnique({ where: { id: projectId } });
        if (!existing) {
          return null;
        }

        const nextStatus = input.status ?? existing.status;
        const archivedAt =
          nextStatus === 'archived'
            ? existing.archivedAt ?? new Date()
            : input.status
              ? null
              : existing.archivedAt;

        await tx.discoveryProject.update({
          where: { id: projectId },
          data: {
            ...(input.title !== undefined ? { title: input.title.trim() } : {}),
            ...(input.summary !== undefined ? { summary: input.summary.trim() } : {}),
            ...(input.status !== undefined ? { status: nextStatus, archivedAt } : {}),
          },
        });

        return fetchFullProject(tx, projectId);
      });
    },

    async archiveProject(projectId: string): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.discoveryProject.findUnique({
          where: { id: projectId },
          include: { businessGoal: true },
        });
        if (!existing) {
          return null;
        }

        await tx.discoveryProject.update({
          where: { id: projectId },
          data: { status: 'archived', archivedAt: new Date() },
        });

        if (existing.businessGoal && existing.businessGoal.status !== 'validated') {
          await tx.discoveryBusinessGoal.update({
            where: { id: existing.businessGoal.id },
            data: { status: 'archived' },
          });
        }

        return fetchFullProject(tx, projectId);
      });
    },

    async deleteProject(
      projectId: string,
    ): Promise<'deleted' | 'not_found' | 'has_validated_versions'> {
      return prisma.$transaction(async (tx) => {
        const existing = await tx.discoveryProject.findUnique({
          where: { id: projectId },
          include: {
            versions: {
              where: { status: 'validated' },
              select: { id: true },
              take: 1,
            },
          },
        });
        if (!existing) {
          return 'not_found';
        }
        if (existing.versions.length > 0 && existing.status !== 'archived') {
          return 'has_validated_versions';
        }

        await tx.discoveryProject.delete({ where: { id: projectId } });
        if (existing.conversationId) {
          await tx.chiefAiConversation
            .delete({ where: { id: existing.conversationId } })
            .catch(() => {});
        }
        return 'deleted';
      });
    },

    async updateGoal(
      projectId: string,
      input: UpdateDiscoveryGoalRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }

        await tx.discoveryBusinessGoal.update({
          where: { id: editable.goalId },
          data: {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.priority !== undefined ? { priority: input.priority } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.businessContext !== undefined ? { businessContext: input.businessContext } : {}),
            ...(input.problemStatement !== undefined ? { problemStatement: input.problemStatement } : {}),
            ...(input.currentState !== undefined ? { currentState: input.currentState } : {}),
            ...(input.desiredFutureState !== undefined ? { desiredFutureState: input.desiredFutureState } : {}),
            ...(input.businessValue !== undefined ? { businessValue: input.businessValue } : {}),
            ...(input.expectedOutcomes !== undefined
              ? {
                  expectedOutcomesJson:
                    input.expectedOutcomes as unknown as Prisma.InputJsonValue,
                }
              : {}),
            ...(input.constraints !== undefined
              ? { constraintsJson: input.constraints as unknown as Prisma.InputJsonValue }
              : {}),
          },
        });

        await tx.discoveryProject.update({
          where: { id: projectId },
          data: {
            updatedAt: new Date(),
            ...(input.status === 'in_review' ? { status: 'in_review' } : {}),
          },
        });

        return fetchFullProject(tx, projectId);
      });
    },

    async addStakeholder(
      projectId: string,
      input: CreateStakeholderRequest,
      origin: DiscoveryItemOrigin = 'user',
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        await tx.discoveryStakeholder.create({
          data: {
            goalId: editable.goalId,
            name: input.name,
            role: input.role,
            influenceLevel: input.influenceLevel,
            interestLevel: input.interestLevel,
            needs: input.needs,
            concerns: input.concerns,
            origin,
            certainty: input.certainty,
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async updateStakeholder(
      projectId: string,
      stakeholderId: string,
      input: UpdateStakeholderRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const existing = await tx.discoveryStakeholder.findFirst({
          where: { id: stakeholderId, goalId: editable.goalId },
        });
        if (!existing) {
          return null;
        }
        await tx.discoveryStakeholder.update({
          where: { id: stakeholderId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.role !== undefined ? { role: input.role } : {}),
            ...(input.influenceLevel !== undefined ? { influenceLevel: input.influenceLevel } : {}),
            ...(input.interestLevel !== undefined ? { interestLevel: input.interestLevel } : {}),
            ...(input.needs !== undefined ? { needs: input.needs } : {}),
            ...(input.concerns !== undefined ? { concerns: input.concerns } : {}),
            ...(input.certainty !== undefined ? { certainty: input.certainty } : {}),
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async deleteStakeholder(
      projectId: string,
      stakeholderId: string,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const deleted = await tx.discoveryStakeholder.deleteMany({
          where: { id: stakeholderId, goalId: editable.goalId },
        });
        if (deleted.count === 0) {
          return null;
        }
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async addSuccessMetric(
      projectId: string,
      input: CreateSuccessMetricRequest,
      origin: DiscoveryItemOrigin = 'user',
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        await tx.discoverySuccessMetric.create({
          data: {
            goalId: editable.goalId,
            name: input.name,
            baseline: input.baseline,
            target: input.target,
            unit: input.unit,
            timeframe: input.timeframe,
            measurementMethod: input.measurementMethod,
            origin,
            certainty: input.certainty,
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async updateSuccessMetric(
      projectId: string,
      metricId: string,
      input: UpdateSuccessMetricRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const existing = await tx.discoverySuccessMetric.findFirst({
          where: { id: metricId, goalId: editable.goalId },
        });
        if (!existing) {
          return null;
        }
        await tx.discoverySuccessMetric.update({
          where: { id: metricId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.baseline !== undefined ? { baseline: input.baseline } : {}),
            ...(input.target !== undefined ? { target: input.target } : {}),
            ...(input.unit !== undefined ? { unit: input.unit } : {}),
            ...(input.timeframe !== undefined ? { timeframe: input.timeframe } : {}),
            ...(input.measurementMethod !== undefined
              ? { measurementMethod: input.measurementMethod }
              : {}),
            ...(input.certainty !== undefined ? { certainty: input.certainty } : {}),
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async deleteSuccessMetric(
      projectId: string,
      metricId: string,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const deleted = await tx.discoverySuccessMetric.deleteMany({
          where: { id: metricId, goalId: editable.goalId },
        });
        if (deleted.count === 0) {
          return null;
        }
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async addAssumption(
      projectId: string,
      input: CreateAssumptionRequest,
      origin: DiscoveryItemOrigin = 'user',
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        await tx.discoveryAssumption.create({
          data: {
            goalId: editable.goalId,
            statement: input.statement,
            category: input.category,
            impactIfWrong: input.impactIfWrong,
            validated: input.validated,
            origin,
            certainty: input.certainty,
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async updateAssumption(
      projectId: string,
      assumptionId: string,
      input: UpdateAssumptionRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const existing = await tx.discoveryAssumption.findFirst({
          where: { id: assumptionId, goalId: editable.goalId },
        });
        if (!existing) {
          return null;
        }
        await tx.discoveryAssumption.update({
          where: { id: assumptionId },
          data: {
            ...(input.statement !== undefined ? { statement: input.statement } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.impactIfWrong !== undefined ? { impactIfWrong: input.impactIfWrong } : {}),
            ...(input.validated !== undefined ? { validated: input.validated } : {}),
            ...(input.certainty !== undefined ? { certainty: input.certainty } : {}),
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async deleteAssumption(
      projectId: string,
      assumptionId: string,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const deleted = await tx.discoveryAssumption.deleteMany({
          where: { id: assumptionId, goalId: editable.goalId },
        });
        if (deleted.count === 0) {
          return null;
        }
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async addRisk(
      projectId: string,
      input: CreateRiskRequest,
      origin: DiscoveryItemOrigin = 'user',
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        await tx.discoveryRisk.create({
          data: {
            goalId: editable.goalId,
            kind: input.kind,
            title: input.title,
            description: input.description,
            severity: input.severity,
            likelihood: input.likelihood,
            mitigation: input.mitigation,
            dependencyOwner: input.dependencyOwner,
            origin,
            certainty: input.certainty,
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async updateRisk(
      projectId: string,
      riskId: string,
      input: UpdateRiskRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const existing = await tx.discoveryRisk.findFirst({
          where: { id: riskId, goalId: editable.goalId },
        });
        if (!existing) {
          return null;
        }
        await tx.discoveryRisk.update({
          where: { id: riskId },
          data: {
            ...(input.kind !== undefined ? { kind: input.kind } : {}),
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.severity !== undefined ? { severity: input.severity } : {}),
            ...(input.likelihood !== undefined ? { likelihood: input.likelihood } : {}),
            ...(input.mitigation !== undefined ? { mitigation: input.mitigation } : {}),
            ...(input.dependencyOwner !== undefined
              ? { dependencyOwner: input.dependencyOwner }
              : {}),
            ...(input.certainty !== undefined ? { certainty: input.certainty } : {}),
          },
        });
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async deleteRisk(
      projectId: string,
      riskId: string,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const editable = await ensureEditableGoalVersion(tx, projectId);
        if (!editable) {
          return null;
        }
        const deleted = await tx.discoveryRisk.deleteMany({
          where: { id: riskId, goalId: editable.goalId },
        });
        if (deleted.count === 0) {
          return null;
        }
        await tx.discoveryProject.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
        return fetchFullProject(tx, projectId);
      });
    },

    async saveValidationReport(
      projectId: string,
      evaluation: FullValidationEvaluation,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const goal = await tx.discoveryBusinessGoal.findUnique({
          where: { projectId },
          select: { id: true, version: true, status: true },
        });
        if (!goal) {
          return null;
        }

        await tx.discoveryValidationReport.create({
          data: {
            projectId,
            goalId: goal.id,
            goalVersion: goal.version,
            status: evaluation.status,
            aiAssisted: evaluation.aiAssisted,
            provider: evaluation.provider,
            model: evaluation.model,
            checksJson: evaluation.checks as unknown as Prisma.InputJsonValue,
            missingJson: evaluation.missingInformation as unknown as Prisma.InputJsonValue,
            conflictsJson: evaluation.conflictingInformation as unknown as Prisma.InputJsonValue,
            suggestionsJson: evaluation.improvementSuggestions as unknown as Prisma.InputJsonValue,
            questionsJson: evaluation.unresolvedQuestions as unknown as Prisma.InputJsonValue,
          },
        });

        if (goal.status === 'draft' && evaluation.status === 'ready_for_approval') {
          await tx.discoveryBusinessGoal.update({
            where: { id: goal.id },
            data: { status: 'in_review' },
          });
          await tx.discoveryProject.update({
            where: { id: projectId },
            data: { status: 'in_review' },
          });
        }

        return fetchFullProject(tx, projectId);
      });
    },

    async approveGoal(
      projectId: string,
      input: ApproveDiscoveryGoalRequest,
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const project = await fetchFullProject(tx, projectId);
        if (!project) {
          return null;
        }

        const approvedAt = new Date();
        const approvedBy = input.approvedBy?.trim() || 'Human Reviewer';
        const approvalNotes = input.approvalNotes?.trim() || null;

        await tx.discoveryBusinessGoal.update({
          where: { id: project.businessGoal.id },
          data: {
            status: 'validated',
            approvedAt,
            approvedBy,
            approvalNotes,
          },
        });

        await tx.discoveryProject.update({
          where: { id: projectId },
          data: { status: 'validated' },
        });

        const snapshot = buildGoalVersionSnapshot(
          {
            ...project.businessGoal,
            status: 'validated',
            approvedAt: approvedAt.toISOString(),
            approvedBy,
            approvalNotes,
          },
          'validated',
        );

        await tx.discoveryGoalVersion.upsert({
          where: {
            projectId_version: {
              projectId,
              version: project.businessGoal.version,
            },
          },
          create: {
            projectId,
            goalId: project.businessGoal.id,
            version: project.businessGoal.version,
            status: 'validated',
            changeSummary:
              approvalNotes || `Approved Business Goal v${project.businessGoal.version}`,
            snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
            approvedAt,
          },
          update: {
            status: 'validated',
            changeSummary:
              approvalNotes || `Approved Business Goal v${project.businessGoal.version}`,
            snapshotJson: snapshot as unknown as Prisma.InputJsonValue,
            approvedAt,
          },
        });

        if (project.latestValidation) {
          await tx.discoveryValidationReport.update({
            where: { id: project.latestValidation.id },
            data: { status: 'validated' },
          });
        }

        return fetchFullProject(tx, projectId);
      });
    },

    async listGoalVersions(projectId: string): Promise<DiscoveryGoalVersion[] | null> {
      const exists = await prisma.discoveryProject.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!exists) {
        return null;
      }

      const rows = await prisma.discoveryGoalVersion.findMany({
        where: { projectId },
        orderBy: { version: 'desc' },
      });

      return rows.map(mapGoalVersion);
    },

    async addAiSuggestions(
      projectId: string,
      candidates: DiscoverySuggestionCandidate[],
    ): Promise<DiscoveryProjectDetail | null> {
      return prisma.$transaction(async (tx) => {
        const exists = await tx.discoveryProject.findUnique({
          where: { id: projectId },
          select: { id: true },
        });
        if (!exists) {
          return null;
        }

        for (const candidate of candidates) {
          await tx.discoveryAiSuggestion.create({
            data: {
              projectId,
              targetType: candidate.targetType,
              fieldKey: candidate.fieldKey,
              summary: candidate.summary,
              rationale: candidate.rationale,
              proposedJson: candidate.proposedData as Prisma.InputJsonValue,
              status: 'pending',
            },
          });
        }

        return fetchFullProject(tx, projectId);
      });
    },

    async acceptSuggestion(params: {
      projectId: string;
      suggestionId: string;
      proposedData?: Record<string, unknown>;
      certainty?: 'confirmed_fact' | 'assumption';
    }): Promise<DiscoveryProjectDetail | 'not_found' | 'already_resolved'> {
      return prisma.$transaction(async (tx) => {
        const suggestion = await tx.discoveryAiSuggestion.findFirst({
          where: { id: params.suggestionId, projectId: params.projectId },
        });
        if (!suggestion) {
          return 'not_found';
        }
        if (suggestion.status !== 'pending') {
          return 'already_resolved';
        }

        const editable = await ensureEditableGoalVersion(tx, params.projectId);
        if (!editable) {
          return 'not_found';
        }

        const goalRow = await tx.discoveryBusinessGoal.findUnique({
          where: { id: editable.goalId },
        });
        if (!goalRow) {
          return 'not_found';
        }

        const payload = {
          ...(suggestion.proposedJson && typeof suggestion.proposedJson === 'object'
            ? (suggestion.proposedJson as Record<string, unknown>)
            : {}),
          ...(params.proposedData ?? {}),
        };
        const certainty = params.certainty ?? 'confirmed_fact';

        switch (suggestion.targetType) {
          case 'goal_field': {
            const key = suggestion.fieldKey as DiscoveryGoalFieldKey | null;
            const rawVal = payload.value;
            const strVal = typeof rawVal === 'string' ? rawVal.trim() : '';
            if (key && strVal) {
              await tx.discoveryBusinessGoal.update({
                where: { id: goalRow.id },
                data: { [key]: strVal },
              });
            }
            break;
          }
          case 'outcome': {
            const current = parseJsonArray<DiscoveryOutcomeItem>(goalRow.expectedOutcomesJson);
            const title =
              typeof payload.title === 'string' && payload.title.trim()
                ? payload.title.trim()
                : suggestion.summary;
            const description =
              typeof payload.description === 'string' ? payload.description.trim() : '';
            current.push({
              id: randomUUID(),
              title,
              description,
              origin: 'ai_accepted',
              certainty,
            });
            await tx.discoveryBusinessGoal.update({
              where: { id: goalRow.id },
              data: { expectedOutcomesJson: current as unknown as Prisma.InputJsonValue },
            });
            break;
          }
          case 'constraint': {
            const current = parseJsonArray<DiscoveryConstraintItem>(goalRow.constraintsJson);
            const description =
              typeof payload.description === 'string' && payload.description.trim()
                ? payload.description.trim()
                : suggestion.summary;
            const category =
              payload.category === 'budget' ||
              payload.category === 'timeline' ||
              payload.category === 'technical' ||
              payload.category === 'regulatory' ||
              payload.category === 'operational'
                ? payload.category
                : 'other';
            current.push({
              id: randomUUID(),
              category,
              description,
              origin: 'ai_accepted',
              certainty,
            });
            await tx.discoveryBusinessGoal.update({
              where: { id: goalRow.id },
              data: { constraintsJson: current as unknown as Prisma.InputJsonValue },
            });
            break;
          }
          case 'stakeholder': {
            await tx.discoveryStakeholder.create({
              data: {
                goalId: goalRow.id,
                name:
                  typeof payload.name === 'string' && payload.name.trim()
                    ? payload.name.trim()
                    : 'Stakeholder',
                role:
                  typeof payload.role === 'string' && payload.role.trim()
                    ? payload.role.trim()
                    : 'Contributor',
                influenceLevel:
                  payload.influenceLevel === 'high' || payload.influenceLevel === 'low'
                    ? payload.influenceLevel
                    : 'medium',
                interestLevel:
                  payload.interestLevel === 'high' || payload.interestLevel === 'low'
                    ? payload.interestLevel
                    : 'medium',
                needs: typeof payload.needs === 'string' ? payload.needs.trim() : '',
                concerns: typeof payload.concerns === 'string' ? payload.concerns.trim() : '',
                origin: 'ai_accepted',
                certainty,
              },
            });
            break;
          }
          case 'success_metric': {
            await tx.discoverySuccessMetric.create({
              data: {
                goalId: goalRow.id,
                name:
                  typeof payload.name === 'string' && payload.name.trim()
                    ? payload.name.trim()
                    : suggestion.summary,
                baseline: typeof payload.baseline === 'string' ? payload.baseline.trim() : '',
                target: typeof payload.target === 'string' ? payload.target.trim() : '',
                unit: typeof payload.unit === 'string' ? payload.unit.trim() : '',
                timeframe: typeof payload.timeframe === 'string' ? payload.timeframe.trim() : '',
                measurementMethod:
                  typeof payload.measurementMethod === 'string'
                    ? payload.measurementMethod.trim()
                    : '',
                origin: 'ai_accepted',
                certainty,
              },
            });
            break;
          }
          case 'assumption': {
            await tx.discoveryAssumption.create({
              data: {
                goalId: goalRow.id,
                statement:
                  typeof payload.statement === 'string' && payload.statement.trim()
                    ? payload.statement.trim()
                    : suggestion.summary,
                category:
                  typeof payload.category === 'string' && payload.category.trim()
                    ? payload.category.trim()
                    : 'operational',
                impactIfWrong:
                  typeof payload.impactIfWrong === 'string' ? payload.impactIfWrong.trim() : '',
                validated: Boolean(payload.validated),
                origin: 'ai_accepted',
                certainty: params.certainty ?? 'assumption',
              },
            });
            break;
          }
          case 'risk': {
            await tx.discoveryRisk.create({
              data: {
                goalId: goalRow.id,
                kind: payload.kind === 'dependency' ? 'dependency' : 'risk',
                title:
                  typeof payload.title === 'string' && payload.title.trim()
                    ? payload.title.trim()
                    : suggestion.summary,
                description:
                  typeof payload.description === 'string' ? payload.description.trim() : '',
                severity:
                  payload.severity === 'high' || payload.severity === 'low'
                    ? payload.severity
                    : 'medium',
                likelihood:
                  payload.likelihood === 'high' || payload.likelihood === 'low'
                    ? payload.likelihood
                    : 'medium',
                mitigation:
                  typeof payload.mitigation === 'string' ? payload.mitigation.trim() : '',
                dependencyOwner:
                  typeof payload.dependencyOwner === 'string'
                    ? payload.dependencyOwner.trim()
                    : '',
                origin: 'ai_accepted',
                certainty,
              },
            });
            break;
          }
        }

        await tx.discoveryAiSuggestion.update({
          where: { id: suggestion.id },
          data: { status: 'accepted' },
        });
        await tx.discoveryProject.update({
          where: { id: params.projectId },
          data: { updatedAt: new Date() },
        });

        const updated = await fetchFullProject(tx, params.projectId);
        return updated ?? 'not_found';
      });
    },

    async dismissSuggestion(
      projectId: string,
      suggestionId: string,
    ): Promise<DiscoveryProjectDetail | 'not_found' | 'already_resolved'> {
      return prisma.$transaction(async (tx) => {
        const suggestion = await tx.discoveryAiSuggestion.findFirst({
          where: { id: suggestionId, projectId },
        });
        if (!suggestion) {
          return 'not_found';
        }
        if (suggestion.status !== 'pending') {
          return 'already_resolved';
        }

        await tx.discoveryAiSuggestion.update({
          where: { id: suggestionId },
          data: { status: 'dismissed' },
        });

        const updated = await fetchFullProject(tx, projectId);
        return updated ?? 'not_found';
      });
    },
  };
}
