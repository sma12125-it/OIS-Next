import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, test } from 'node:test';
import { parseApiEnv } from '@ois/config';
import type {
  ApproveDiscoveryGoalRequest,
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  CreateAssumptionRequest,
  CreateDiscoveryProjectRequest,
  CreateRiskRequest,
  CreateStakeholderRequest,
  CreateSuccessMetricRequest,
  DiscoveryAiSuggestion,
  DiscoveryAssumption,
  DiscoveryBusinessGoal,
  DiscoveryConstraintItem,
  DiscoveryGoalVersion,
  DiscoveryItemOrigin,
  DiscoveryOutcomeItem,
  DiscoveryProjectDetail,
  DiscoveryProjectSummary,
  DiscoveryRisk,
  DiscoveryStakeholder,
  DiscoverySuccessMetric,
  DiscoveryValidationReport,
  UpdateAssumptionRequest,
  UpdateDiscoveryGoalRequest,
  UpdateDiscoveryProjectRequest,
  UpdateRiskRequest,
  UpdateStakeholderRequest,
  UpdateSuccessMetricRequest,
} from '@ois/contracts';
import { createAiGateway } from '../ai-gateway/index.ts';
import { createApiApp } from '../app.ts';
import type {
  ConversationRepository,
  CreateTurnMessagesInput,
  CreateTurnMessagesResult,
  PrepareRetryResult,
  UpdateAssistantMessageInput,
} from '../chief-ai/repository.ts';
import { createChiefAiService } from '../chief-ai/service.ts';
import { DEFAULT_CONVERSATION_TITLE } from '../chief-ai/prompts.ts';
import type { DiscoverySuggestionCandidate } from './aiExtraction.ts';
import { buildGoalVersionSnapshot, computeDiscoveryProgress } from './progress.ts';
import type { DiscoveryRepository } from './repository.ts';
import { createDiscoveryService } from './service.ts';
import { evaluateBusinessGoalRules, type FullValidationEvaluation } from './validation.ts';

function createInMemoryConversationRepo(): {
  repo: ConversationRepository;
  getDetail(id: string): ChiefAiConversationDetail | null;
} {
  let seq = 0;
  const conversations = new Map<
    string,
    { id: string; title: string; createdAt: string; updatedAt: string }
  >();
  const messagesByConv = new Map<string, ChiefAiMessage[]>();

  const repo: ConversationRepository = {
    async listConversations(): Promise<ChiefAiConversationSummary[]> {
      return [...conversations.values()].map((c) => {
        const msgs = messagesByConv.get(c.id) ?? [];
        const last = msgs[msgs.length - 1];
        return {
          id: c.id,
          title: c.title,
          messageCount: msgs.length,
          lastMessagePreview: last?.content ?? null,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      });
    },

    async createConversation(title?: string): Promise<ChiefAiConversationDetail> {
      seq += 1;
      const now = new Date().toISOString();
      const id = `conv-${seq}`;
      const record = {
        id,
        title: title?.trim() || DEFAULT_CONVERSATION_TITLE,
        createdAt: now,
        updatedAt: now,
      };
      conversations.set(id, record);
      messagesByConv.set(id, []);
      return { ...record, messages: [] };
    },

    async getConversation(conversationId: string): Promise<ChiefAiConversationDetail | null> {
      const conv = conversations.get(conversationId);
      if (!conv) return null;
      return { ...conv, messages: [...(messagesByConv.get(conversationId) ?? [])] };
    },

    async listMessages(conversationId: string): Promise<ChiefAiMessage[] | null> {
      if (!conversations.has(conversationId)) return null;
      return [...(messagesByConv.get(conversationId) ?? [])];
    },

    async renameConversation(id: string, title: string) {
      const conv = conversations.get(id);
      if (!conv) return null;
      conv.title = title.trim();
      const msgs = messagesByConv.get(id) ?? [];
      return {
        ...conv,
        messageCount: msgs.length,
        lastMessagePreview: msgs[msgs.length - 1]?.content ?? null,
      };
    },

    async deleteConversation(id: string): Promise<boolean> {
      messagesByConv.delete(id);
      return conversations.delete(id);
    },

    async createTurnMessages(
      input: CreateTurnMessagesInput,
    ): Promise<CreateTurnMessagesResult | null> {
      const conv = conversations.get(input.conversationId);
      if (!conv) return null;
      const msgs = messagesByConv.get(conv.id) ?? [];
      const now = new Date().toISOString();
      const nextSeq = msgs.length + 1;
      const userMessage: ChiefAiMessage = {
        id: `msg-${nextSeq}`,
        conversationId: conv.id,
        sequence: nextSeq,
        role: 'user',
        content: input.userContent,
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
      const assistantMessage: ChiefAiMessage = {
        id: `msg-${nextSeq + 1}`,
        conversationId: conv.id,
        sequence: nextSeq + 1,
        role: 'assistant',
        content: '',
        status: 'streaming',
        provider: input.provider,
        model: input.model,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
      msgs.push(userMessage, assistantMessage);
      messagesByConv.set(conv.id, msgs);
      conv.updatedAt = now;
      return {
        conversationTitle: conv.title,
        userMessage,
        assistantMessage,
        history: msgs.slice(0, -1),
      };
    },

    async prepareRetryTurn(params): Promise<PrepareRetryResult | 'not_found' | 'not_retryable'> {
      const conv = conversations.get(params.conversationId);
      if (!conv) return 'not_found';
      const msgs = messagesByConv.get(conv.id) ?? [];
      const last = msgs[msgs.length - 1];
      if (!last || last.role !== 'assistant') return 'not_retryable';
      last.status = 'streaming';
      last.content = '';
      last.provider = params.provider;
      last.model = params.model;
      return {
        conversationTitle: conv.title,
        assistantMessage: last,
        priorHistory: msgs.slice(0, -1),
      };
    },

    async updateAssistantMessage(input: UpdateAssistantMessageInput): Promise<ChiefAiMessage> {
      for (const [convId, msgs] of messagesByConv.entries()) {
        const idx = msgs.findIndex((m) => m.id === input.messageId);
        if (idx >= 0) {
          const updated: ChiefAiMessage = {
            ...msgs[idx]!,
            content: input.content,
            status: input.status,
            provider: input.provider ?? msgs[idx]!.provider,
            model: input.model ?? msgs[idx]!.model,
            errorCode: input.errorCode ?? null,
            errorMessage: input.errorMessage ?? null,
            updatedAt: new Date().toISOString(),
          };
          msgs[idx] = updated;
          const conv = conversations.get(convId);
          if (conv) conv.updatedAt = updated.updatedAt;
          return updated;
        }
      }
      throw new Error(`Message ${input.messageId} not found`);
    },
  };

  return {
    repo,
    getDetail: (id: string) => {
      const conv = conversations.get(id);
      if (!conv) return null;
      return { ...conv, messages: [...(messagesByConv.get(id) ?? [])] };
    },
  };
}

function createInMemoryDiscoveryRepository(
  convStore: ReturnType<typeof createInMemoryConversationRepo>,
): DiscoveryRepository {
  let seq = 0;
  const nextId = (prefix: string) => {
    seq += 1;
    return `${prefix}-${seq}`;
  };

  interface StoredProject {
    id: string;
    title: string;
    summary: string;
    status: DiscoveryProjectDetail['status'];
    conversationId: string;
    businessGoal: DiscoveryBusinessGoal;
    latestValidation: DiscoveryValidationReport | null;
    suggestions: DiscoveryAiSuggestion[];
    versions: DiscoveryGoalVersion[];
    createdAt: string;
    updatedAt: string;
    archivedAt: string | null;
  }

  const projects = new Map<string, StoredProject>();

  const toDetail = (p: StoredProject): DiscoveryProjectDetail => ({
    id: p.id,
    title: p.title,
    summary: p.summary,
    status: p.status,
    conversationId: p.conversationId,
    conversation: convStore.getDetail(p.conversationId),
    businessGoal: structuredClone(p.businessGoal),
    progress: computeDiscoveryProgress(p.businessGoal),
    latestValidation: p.latestValidation ? structuredClone(p.latestValidation) : null,
    pendingSuggestions: p.suggestions
      .filter((s) => s.status === 'pending')
      .map((s) => structuredClone(s)),
    versions: p.versions
      .slice()
      .sort((a, b) => b.version - a.version)
      .map((v) => structuredClone(v)),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    archivedAt: p.archivedAt,
  });

  const ensureEditableDraft = (p: StoredProject) => {
    if (p.businessGoal.status !== 'validated') {
      return;
    }
    const now = new Date().toISOString();
    const hasSnapshot = p.versions.some((v) => v.version === p.businessGoal.version);
    if (!hasSnapshot) {
      p.versions.push({
        id: nextId('ver'),
        projectId: p.id,
        goalId: p.businessGoal.id,
        version: p.businessGoal.version,
        status: 'validated',
        changeSummary: `Preserved validated Business Goal v${p.businessGoal.version}`,
        snapshot: buildGoalVersionSnapshot(
          p.businessGoal,
          p.latestValidation?.status ?? 'validated',
        ),
        approvedAt: p.businessGoal.approvedAt,
        createdAt: now,
      });
    }
    p.businessGoal.version += 1;
    p.businessGoal.status = 'draft';
    p.businessGoal.approvedAt = null;
    p.businessGoal.approvedBy = null;
    p.businessGoal.approvalNotes = null;
    p.businessGoal.updatedAt = now;
    if (p.status === 'validated') {
      p.status = 'active';
    }
    p.updatedAt = now;
  };

  return {
    async listProjects(includeArchived = false): Promise<DiscoveryProjectSummary[]> {
      return [...projects.values()]
        .filter((p) => (includeArchived ? true : p.status !== 'archived' && p.archivedAt === null))
        .map((p) => ({
          id: p.id,
          title: p.title,
          summary: p.summary,
          status: p.status,
          conversationId: p.conversationId,
          goalTitle: p.businessGoal.title,
          goalStatus: p.businessGoal.status,
          goalVersion: p.businessGoal.version,
          priority: p.businessGoal.priority,
          progress: computeDiscoveryProgress(p.businessGoal),
          validationStatus: p.latestValidation?.status ?? null,
          pendingSuggestionCount: p.suggestions.filter((s) => s.status === 'pending').length,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          archivedAt: p.archivedAt,
        }));
    },

    async createProject(input: CreateDiscoveryProjectRequest): Promise<DiscoveryProjectDetail> {
      const now = new Date().toISOString();
      const conv = await convStore.repo.createConversation(`Discovery · ${input.title.trim()}`);
      const projectId = nextId('proj');
      const goalId = nextId('goal');
      const goal: DiscoveryBusinessGoal = {
        id: goalId,
        projectId,
        version: 1,
        status: 'draft',
        priority: input.priority ?? 'medium',
        title: input.title.trim(),
        businessContext: input.summary?.trim() ?? '',
        problemStatement: input.initialIdea?.trim() ?? '',
        currentState: '',
        desiredFutureState: '',
        businessValue: '',
        expectedOutcomes: [],
        constraints: [],
        stakeholders: [],
        successMetrics: [],
        assumptions: [],
        risks: [],
        approvedAt: null,
        approvedBy: null,
        approvalNotes: null,
        createdAt: now,
        updatedAt: now,
      };
      const stored: StoredProject = {
        id: projectId,
        title: input.title.trim(),
        summary: input.summary?.trim() ?? '',
        status: 'active',
        conversationId: conv.id,
        businessGoal: goal,
        latestValidation: null,
        suggestions: [],
        versions: [],
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      };
      projects.set(projectId, stored);
      return toDetail(stored);
    },

    async getProject(projectId: string) {
      const p = projects.get(projectId);
      return p ? toDetail(p) : null;
    },

    async updateProject(projectId: string, input: UpdateDiscoveryProjectRequest) {
      const p = projects.get(projectId);
      if (!p) return null;
      if (input.title !== undefined) p.title = input.title.trim();
      if (input.summary !== undefined) p.summary = input.summary.trim();
      if (input.status !== undefined) {
        p.status = input.status;
        p.archivedAt = input.status === 'archived' ? new Date().toISOString() : null;
      }
      p.updatedAt = new Date().toISOString();
      return toDetail(p);
    },

    async archiveProject(projectId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      const now = new Date().toISOString();
      p.status = 'archived';
      p.archivedAt = now;
      p.updatedAt = now;
      return toDetail(p);
    },

    async deleteProject(projectId: string) {
      const p = projects.get(projectId);
      if (!p) return 'not_found';
      if (
        p.businessGoal.status === 'validated' ||
        p.versions.some((v) => v.status === 'validated')
      ) {
        return 'has_validated_versions';
      }
      projects.delete(projectId);
      return 'deleted';
    },

    async updateGoal(projectId: string, input: UpdateDiscoveryGoalRequest) {
      const p = projects.get(projectId);
      if (!p) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      p.businessGoal = {
        ...p.businessGoal,
        ...input,
        updatedAt: now,
      };
      p.updatedAt = now;
      return toDetail(p);
    },

    async addStakeholder(
      projectId: string,
      input: CreateStakeholderRequest,
      origin: DiscoveryItemOrigin = 'user',
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      const item: DiscoveryStakeholder = {
        id: nextId('stk'),
        goalId: p.businessGoal.id,
        name: input.name,
        role: input.role,
        influenceLevel: input.influenceLevel ?? 'medium',
        interestLevel: input.interestLevel ?? 'medium',
        needs: input.needs ?? '',
        concerns: input.concerns ?? '',
        origin,
        certainty: input.certainty ?? 'confirmed_fact',
        createdAt: now,
        updatedAt: now,
      };
      p.businessGoal.stakeholders.push(item);
      p.updatedAt = now;
      return toDetail(p);
    },

    async updateStakeholder(
      projectId: string,
      stakeholderId: string,
      input: UpdateStakeholderRequest,
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      const idx = p.businessGoal.stakeholders.findIndex((s) => s.id === stakeholderId);
      if (idx < 0) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      p.businessGoal.stakeholders[idx] = {
        ...p.businessGoal.stakeholders[idx]!,
        ...input,
        updatedAt: now,
      };
      p.updatedAt = now;
      return toDetail(p);
    },

    async deleteStakeholder(projectId: string, stakeholderId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      const exists = p.businessGoal.stakeholders.some((s) => s.id === stakeholderId);
      if (!exists) return null;
      ensureEditableDraft(p);
      p.businessGoal.stakeholders = p.businessGoal.stakeholders.filter(
        (s) => s.id !== stakeholderId,
      );
      return toDetail(p);
    },

    async addSuccessMetric(
      projectId: string,
      input: CreateSuccessMetricRequest,
      origin: DiscoveryItemOrigin = 'user',
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      const item: DiscoverySuccessMetric = {
        id: nextId('met'),
        goalId: p.businessGoal.id,
        name: input.name,
        baseline: input.baseline ?? '',
        target: input.target ?? '',
        unit: input.unit ?? '',
        timeframe: input.timeframe ?? '',
        measurementMethod: input.measurementMethod ?? '',
        origin,
        certainty: input.certainty ?? 'confirmed_fact',
        createdAt: now,
        updatedAt: now,
      };
      p.businessGoal.successMetrics.push(item);
      p.updatedAt = now;
      return toDetail(p);
    },

    async updateSuccessMetric(
      projectId: string,
      metricId: string,
      input: UpdateSuccessMetricRequest,
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      const idx = p.businessGoal.successMetrics.findIndex((m) => m.id === metricId);
      if (idx < 0) return null;
      ensureEditableDraft(p);
      p.businessGoal.successMetrics[idx] = {
        ...p.businessGoal.successMetrics[idx]!,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      return toDetail(p);
    },

    async deleteSuccessMetric(projectId: string, metricId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      if (!p.businessGoal.successMetrics.some((m) => m.id === metricId)) return null;
      ensureEditableDraft(p);
      p.businessGoal.successMetrics = p.businessGoal.successMetrics.filter(
        (m) => m.id !== metricId,
      );
      return toDetail(p);
    },

    async addAssumption(
      projectId: string,
      input: CreateAssumptionRequest,
      origin: DiscoveryItemOrigin = 'user',
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      const item: DiscoveryAssumption = {
        id: nextId('asm'),
        goalId: p.businessGoal.id,
        statement: input.statement,
        category: input.category ?? 'operational',
        impactIfWrong: input.impactIfWrong ?? '',
        validated: input.validated ?? false,
        origin,
        certainty: input.certainty ?? 'assumption',
        createdAt: now,
        updatedAt: now,
      };
      p.businessGoal.assumptions.push(item);
      return toDetail(p);
    },

    async updateAssumption(
      projectId: string,
      assumptionId: string,
      input: UpdateAssumptionRequest,
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      const idx = p.businessGoal.assumptions.findIndex((a) => a.id === assumptionId);
      if (idx < 0) return null;
      ensureEditableDraft(p);
      p.businessGoal.assumptions[idx] = {
        ...p.businessGoal.assumptions[idx]!,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      return toDetail(p);
    },

    async deleteAssumption(projectId: string, assumptionId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      if (!p.businessGoal.assumptions.some((a) => a.id === assumptionId)) return null;
      ensureEditableDraft(p);
      p.businessGoal.assumptions = p.businessGoal.assumptions.filter(
        (a) => a.id !== assumptionId,
      );
      return toDetail(p);
    },

    async addRisk(
      projectId: string,
      input: CreateRiskRequest,
      origin: DiscoveryItemOrigin = 'user',
    ) {
      const p = projects.get(projectId);
      if (!p) return null;
      ensureEditableDraft(p);
      const now = new Date().toISOString();
      const item: DiscoveryRisk = {
        id: nextId('rsk'),
        goalId: p.businessGoal.id,
        kind: input.kind ?? 'risk',
        title: input.title,
        description: input.description ?? '',
        severity: input.severity ?? 'medium',
        likelihood: input.likelihood ?? 'medium',
        mitigation: input.mitigation ?? '',
        dependencyOwner: input.dependencyOwner ?? '',
        origin,
        certainty: input.certainty ?? 'confirmed_fact',
        createdAt: now,
        updatedAt: now,
      };
      p.businessGoal.risks.push(item);
      return toDetail(p);
    },

    async updateRisk(projectId: string, riskId: string, input: UpdateRiskRequest) {
      const p = projects.get(projectId);
      if (!p) return null;
      const idx = p.businessGoal.risks.findIndex((r) => r.id === riskId);
      if (idx < 0) return null;
      ensureEditableDraft(p);
      p.businessGoal.risks[idx] = {
        ...p.businessGoal.risks[idx]!,
        ...input,
        updatedAt: new Date().toISOString(),
      };
      return toDetail(p);
    },

    async deleteRisk(projectId: string, riskId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      if (!p.businessGoal.risks.some((r) => r.id === riskId)) return null;
      ensureEditableDraft(p);
      p.businessGoal.risks = p.businessGoal.risks.filter((r) => r.id !== riskId);
      return toDetail(p);
    },

    async saveValidationReport(projectId: string, evaluation: FullValidationEvaluation) {
      const p = projects.get(projectId);
      if (!p) return null;
      const now = new Date().toISOString();
      p.latestValidation = {
        id: nextId('val'),
        projectId: p.id,
        goalId: p.businessGoal.id,
        goalVersion: p.businessGoal.version,
        status: evaluation.status,
        aiAssisted: evaluation.aiAssisted,
        provider: evaluation.provider,
        model: evaluation.model,
        checks: evaluation.checks,
        missingInformation: evaluation.missingInformation,
        conflictingInformation: evaluation.conflictingInformation,
        improvementSuggestions: evaluation.improvementSuggestions,
        unresolvedQuestions: evaluation.unresolvedQuestions,
        createdAt: now,
      };
      if (p.businessGoal.status === 'draft') {
        p.businessGoal.status = 'in_review';
      }
      if (p.status === 'active') {
        p.status = 'in_review';
      }
      return toDetail(p);
    },

    async approveGoal(projectId: string, input: ApproveDiscoveryGoalRequest) {
      const p = projects.get(projectId);
      if (!p) return null;
      const now = new Date().toISOString();
      p.businessGoal.status = 'validated';
      p.businessGoal.approvedAt = now;
      p.businessGoal.approvedBy = input.approvedBy?.trim() || 'Discovery Owner';
      p.businessGoal.approvalNotes = input.approvalNotes?.trim() || null;
      p.businessGoal.updatedAt = now;
      p.status = 'validated';
      if (p.latestValidation) {
        p.latestValidation.status = 'validated';
      }
      p.versions = p.versions.filter((v) => v.version !== p.businessGoal.version);
      p.versions.push({
        id: nextId('ver'),
        projectId: p.id,
        goalId: p.businessGoal.id,
        version: p.businessGoal.version,
        status: 'validated',
        changeSummary:
          input.approvalNotes?.trim() || `Approved Business Goal v${p.businessGoal.version}`,
        snapshot: buildGoalVersionSnapshot(p.businessGoal, 'validated'),
        approvedAt: now,
        createdAt: now,
      });
      p.updatedAt = now;
      return toDetail(p);
    },

    async listGoalVersions(projectId: string) {
      const p = projects.get(projectId);
      if (!p) return null;
      return p.versions.slice().sort((a, b) => b.version - a.version);
    },

    async addAiSuggestions(projectId: string, candidates: DiscoverySuggestionCandidate[]) {
      const p = projects.get(projectId);
      if (!p) return null;
      const now = new Date().toISOString();
      for (const c of candidates) {
        p.suggestions.push({
          id: nextId('sug'),
          projectId: p.id,
          targetType: c.targetType,
          fieldKey: c.fieldKey ?? null,
          summary: c.summary,
          rationale: c.rationale,
          proposedData: c.proposedData,
          certainty: 'ai_suggestion',
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        });
      }
      return toDetail(p);
    },

    async acceptSuggestion(params) {
      const p = projects.get(params.projectId);
      if (!p) return 'not_found';
      const sug = p.suggestions.find((s) => s.id === params.suggestionId);
      if (!sug) return 'not_found';
      if (sug.status !== 'pending') return 'already_resolved';

      ensureEditableDraft(p);
      const data = { ...sug.proposedData, ...params.proposedData };
      const certainty = params.certainty ?? 'confirmed_fact';
      const now = new Date().toISOString();

      if (sug.targetType === 'goal_field' && sug.fieldKey) {
        const value = typeof data.value === 'string' ? data.value : sug.summary;
        p.businessGoal = {
          ...p.businessGoal,
          [sug.fieldKey]: value,
          updatedAt: now,
        };
      } else if (sug.targetType === 'outcome') {
        const nextOutcome: DiscoveryOutcomeItem = {
          id: nextId('out'),
          title: typeof data.title === 'string' ? data.title : sug.summary,
          description: typeof data.description === 'string' ? data.description : '',
          origin: 'ai_accepted',
          certainty,
        };
        p.businessGoal.expectedOutcomes.push(nextOutcome);
      } else if (sug.targetType === 'constraint') {
        const nextConstraint: DiscoveryConstraintItem = {
          id: nextId('con'),
          category: (data.category as DiscoveryConstraintItem['category']) ?? 'operational',
          description: typeof data.description === 'string' ? data.description : sug.summary,
          origin: 'ai_accepted',
          certainty,
        };
        p.businessGoal.constraints.push(nextConstraint);
      } else if (sug.targetType === 'stakeholder') {
        await this.addStakeholder(
          params.projectId,
          {
            name: typeof data.name === 'string' ? data.name : sug.summary,
            role: typeof data.role === 'string' ? data.role : 'Operational Lead',
            influenceLevel: 'medium',
            interestLevel: 'high',
            needs: '',
            concerns: '',
            certainty,
          },
          'ai_accepted',
        );
      } else if (sug.targetType === 'success_metric') {
        await this.addSuccessMetric(
          params.projectId,
          {
            name: typeof data.name === 'string' ? data.name : sug.summary,
            baseline: typeof data.baseline === 'string' ? data.baseline : 'Baseline TBD',
            target: typeof data.target === 'string' ? data.target : '25%',
            unit: typeof data.unit === 'string' ? data.unit : '%',
            timeframe: typeof data.timeframe === 'string' ? data.timeframe : 'Q3',
            measurementMethod: '',
            certainty,
          },
          'ai_accepted',
        );
      } else if (sug.targetType === 'assumption') {
        await this.addAssumption(
          params.projectId,
          {
            statement: typeof data.statement === 'string' ? data.statement : sug.summary,
            category: 'operational',
            impactIfWrong: '',
            validated: false,
            certainty: 'assumption',
          },
          'ai_accepted',
        );
      } else if (sug.targetType === 'risk') {
        await this.addRisk(
          params.projectId,
          {
            kind: data.kind === 'dependency' ? 'dependency' : 'risk',
            title: typeof data.title === 'string' ? data.title : sug.summary,
            description: typeof data.description === 'string' ? data.description : '',
            severity: 'medium',
            likelihood: 'medium',
            mitigation: typeof data.mitigation === 'string' ? data.mitigation : 'Monitor closely',
            dependencyOwner: '',
            certainty,
          },
          'ai_accepted',
        );
      }

      sug.status = 'accepted';
      sug.updatedAt = now;
      return toDetail(p);
    },

    async dismissSuggestion(projectId: string, suggestionId: string) {
      const p = projects.get(projectId);
      if (!p) return 'not_found';
      const sug = p.suggestions.find((s) => s.id === suggestionId);
      if (!sug) return 'not_found';
      if (sug.status !== 'pending') return 'already_resolved';
      sug.status = 'dismissed';
      sug.updatedAt = new Date().toISOString();
      return toDetail(p);
    },
  };
}

async function startTestServer(app: ReturnType<typeof createApiApp>) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return {
    baseUrl,
    close: () => new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

describe('M3 Discovery & Business Goal Backend', () => {
  test('1. validation engine inspects all 9 dimensions and detects blocking gaps and conflicts', () => {
    const now = new Date().toISOString();
    const incompleteGoal: DiscoveryBusinessGoal = {
      id: 'g1',
      projectId: 'p1',
      version: 1,
      status: 'draft',
      priority: 'high',
      title: 'Support Modernization',
      businessContext: 'Too short',
      problemStatement: 'Too short',
      currentState: '',
      desiredFutureState: '',
      businessValue: '',
      expectedOutcomes: [],
      constraints: [],
      stakeholders: [
        {
          id: 's1',
          goalId: 'g1',
          name: 'Ops Team',
          role: 'Support Lead',
          influenceLevel: 'high',
          interestLevel: 'high',
          needs: '',
          concerns: '',
          origin: 'ai_suggested',
          certainty: 'ai_suggestion',
          createdAt: now,
          updatedAt: now,
        },
      ],
      successMetrics: [],
      assumptions: [],
      risks: [
        {
          id: 'r1',
          goalId: 'g1',
          kind: 'risk',
          title: 'Vendor outage',
          description: '',
          severity: 'high',
          likelihood: 'medium',
          mitigation: '',
          dependencyOwner: '',
          origin: 'user',
          certainty: 'confirmed_fact',
          createdAt: now,
          updatedAt: now,
        },
      ],
      approvedAt: null,
      approvedBy: null,
      approvalNotes: null,
      createdAt: now,
      updatedAt: now,
    };

    const report = evaluateBusinessGoalRules(incompleteGoal);
    assert.equal(report.checks.length, 9);
    assert.equal(report.status, 'incomplete');
    assert.ok(report.missingInformation.some((i) => i.severity === 'blocking'));
    assert.ok(
      report.conflictingInformation.some((i) => i.dimension === 'internalConsistency'),
    );
    assert.ok(report.unresolvedQuestions.length > 0);
  });

  test('2. Discovery API enforces database unavailability honestly when DATABASE_URL is absent', async () => {
    const env = parseApiEnv({});
    const app = createApiApp(env);
    const { baseUrl, close } = await startTestServer(app);
    try {
      const res = await fetch(`${baseUrl}/api/v1/discovery/projects`);
      assert.equal(res.status, 503);
      const body = (await res.json()) as { code: string };
      assert.equal(body.code, 'database_unavailable');
    } finally {
      await close();
    }
  });

  test('3. End-to-end Discovery lifecycle: CRUD, Chief AI stream & extract, validation gating, approval, v2 versioning, M4 handoff, and safe delete', async () => {
    const env = parseApiEnv({ AI_PROVIDER: 'mock' });
    const gateway = createAiGateway({ env });
    const convStore = createInMemoryConversationRepo();
    const discoveryRepo = createInMemoryDiscoveryRepository(convStore);
    const chiefAiService = createChiefAiService({
      env,
      gateway,
      repository: convStore.repo,
    });
    const aiSettingsService = {
      async resolveRuntimeAiConfig() {
        return {
          mode: 'mock' as const,
          provider: 'mock' as const,
          model: 'mock-ois-v1',
          configured: true,
          source: 'env' as const,
          apiKey: null,
          baseUrl: null,
          message: 'Mock active',
        };
      },
      async getSettings() {
        throw new Error('unused');
      },
      async updateSettings() {
        throw new Error('unused');
      },
      async testConnection() {
        throw new Error('unused');
      },
      async listProviderModels() {
        throw new Error('unused');
      },
    };

    const discoveryService = createDiscoveryService({
      env,
      aiSettingsService,
      chiefAiService,
      gateway,
      repository: discoveryRepo,
    });

    const app = createApiApp(env, { discoveryService, chiefAiService });
    const { baseUrl, close } = await startTestServer(app);

    try {
      // Create project
      const createRes = await fetch(`${baseUrl}/api/v1/discovery/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Support Triage Modernization',
          summary: 'Enterprise support desk handles 1200 weekly tickets across 3 shifts.',
          initialIdea:
            'High manual ticket routing delays SLA response times and causes escalations.',
          priority: 'high',
        }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as { project: DiscoveryProjectDetail };
      const projectId = created.project.id;
      assert.ok(created.project.conversationId);
      assert.equal(created.project.businessGoal.version, 1);

      // M4 handoff must reject before validation & approval
      const earlyHandoff = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/handoff`);
      assert.equal(earlyHandoff.status, 409);
      const earlyBody = (await earlyHandoff.json()) as { code: string };
      assert.equal(earlyBody.code, 'goal_not_validated');

      // Approval must reject when blocking gaps remain
      const blockedApprove = await fetch(
        `${baseUrl}/api/v1/discovery/projects/${projectId}/approve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approvedBy: 'Director' }),
        },
      );
      assert.equal(blockedApprove.status, 409);
      const blockedBody = (await blockedApprove.json()) as { code: string; details: string[] };
      assert.equal(blockedBody.code, 'validation_failed');
      assert.ok(blockedBody.details.length > 0);

      // Stream contextual Chief AI assistance
      const assistRes = await fetch(
        `${baseUrl}/api/v1/discovery/projects/${projectId}/assist/stream`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: 'Help clarify KPIs and stakeholders for ticket routing SLA.',
          }),
        },
      );
      assert.equal(assistRes.status, 200);
      const sseText = await assistRes.text();
      assert.ok(sseText.includes('event: session'));
      assert.ok(sseText.includes('event: completed'));

      // Extract AI suggestions without overwriting confirmed user fields
      const extractRes = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText:
            'Stakeholders include Operations Manager. KPI: reduce response time by 40% in Q2. Budget constraint under $50k. Risk of CRM integration delay.',
        }),
      });
      assert.equal(extractRes.status, 200);
      const extracted = (await extractRes.json()) as {
        project: DiscoveryProjectDetail;
        suggestionsAdded: number;
      };
      assert.ok(extracted.suggestionsAdded > 0);
      const firstSuggestion = extracted.project.pendingSuggestions[0]!;
      assert.equal(firstSuggestion.certainty, 'ai_suggestion');

      // Accept first suggestion explicitly as confirmed_fact, dismiss remaining if any
      const acceptRes = await fetch(
        `${baseUrl}/api/v1/discovery/projects/${projectId}/suggestions/${firstSuggestion.id}/accept`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ certainty: 'confirmed_fact' }),
        },
      );
      assert.equal(acceptRes.status, 200);
      for (const rest of extracted.project.pendingSuggestions.slice(1)) {
        const disRes = await fetch(
          `${baseUrl}/api/v1/discovery/projects/${projectId}/suggestions/${rest.id}/dismiss`,
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
        );
        assert.equal(disRes.status, 200);
      }

      // Fill complete validated Business Goal fields & relational items
      const patchGoalRes = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/goal`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Automated Support Triage & SLA Stabilization',
          businessContext:
            'Customer Support handles 1200+ weekly inbound requests across web, email, and chat channels.',
          problemStatement:
            'Manual ticket triage causes 4.5-hour initial delays and inconsistent priority assignment across shifts.',
          currentState:
            'Agents manually tag and route every ticket in spreadsheets and legacy queues with high rework.',
          desiredFutureState:
            'Inbound requests are automatically classified, routed to the right queue, and tracked against SLA targets.',
          businessValue:
            'Reduces SLA breaches by 45% and reclaims 120 agent hours monthly for complex customer resolution.',
          expectedOutcomes: [
            {
              id: 'out-1',
              title: 'Automated first-line routing accuracy above 90%',
              description: 'Eliminate manual queue triage for standard billing and access tickets.',
              origin: 'user',
              certainty: 'confirmed_fact',
            },
          ],
          constraints: [
            {
              id: 'con-1',
              category: 'budget',
              description: 'Implementation budget capped at $45,000 for Phase 1.',
              origin: 'user',
              certainty: 'confirmed_fact',
            },
          ],
        }),
      });
      assert.equal(patchGoalRes.status, 200);

      await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/stakeholders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Support Operations Director',
          role: 'Executive Sponsor',
          influenceLevel: 'high',
          interestLevel: 'high',
          needs: 'Live SLA compliance visibility',
          concerns: 'Misrouted VIP escalations',
          certainty: 'confirmed_fact',
        }),
      });

      await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/metrics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Median First Response Time',
          baseline: '270',
          target: '45',
          unit: 'minutes',
          timeframe: '90 days post-launch',
          measurementMethod: 'Helpdesk SLA telemetry report',
          certainty: 'confirmed_fact',
        }),
      });

      await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/assumptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statement: 'Existing ticket taxonomy covers 85% of inbound request categories.',
          category: 'data',
          impactIfWrong: 'Requires taxonomy workshop before Phase 1 rollout.',
          validated: true,
          certainty: 'confirmed_fact',
        }),
      });

      await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/risks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'risk',
          title: 'CRM webhook rate limits during peak hours',
          description: 'Burst traffic could throttle automated enrichment.',
          severity: 'high',
          likelihood: 'medium',
          mitigation: 'Batch webhook sync and queue fallback routing.',
          certainty: 'confirmed_fact',
        }),
      });

      // Validate Business Goal
      const valRes = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiAssisted: true }),
      });
      assert.equal(valRes.status, 200);
      const valBody = (await valRes.json()) as { project: DiscoveryProjectDetail };
      assert.equal(valBody.project.latestValidation?.status, 'ready_for_approval');

      // Approve Business Goal v1
      const approveRes = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvedBy: 'VP Support',
          approvalNotes: 'Approved for M4 Consultation & Blueprint.',
        }),
      });
      assert.equal(approveRes.status, 200);
      const approved = (await approveRes.json()) as { project: DiscoveryProjectDetail };
      assert.equal(approved.project.businessGoal.status, 'validated');
      assert.equal(approved.project.businessGoal.version, 1);
      assert.equal(approved.project.versions.length, 1);

      // M4 Handoff returns valid contract
      const handoffRes = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}/handoff`);
      assert.equal(handoffRes.status, 200);
      const handoff = (await handoffRes.json()) as {
        contractVersion: string;
        version: number;
        validationStatus: string;
      };
      assert.equal(handoff.contractVersion, '1.0');
      assert.equal(handoff.version, 1);
      assert.equal(handoff.validationStatus, 'validated');

      // Editing validated goal bumps working draft to v2 while preserving v1
      const editAfterApprove = await fetch(
        `${baseUrl}/api/v1/discovery/projects/${projectId}/goal`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessValue:
              'Updated ROI calculation: saves 140 agent hours monthly plus SLA penalty avoidance.',
          }),
        },
      );
      assert.equal(editAfterApprove.status, 200);
      const bumped = (await editAfterApprove.json()) as { project: DiscoveryProjectDetail };
      assert.equal(bumped.project.businessGoal.version, 2);
      assert.equal(bumped.project.businessGoal.status, 'draft');
      assert.equal(bumped.project.versions.length, 1);
      assert.equal(bumped.project.versions[0]!.version, 1);
      assert.equal(bumped.project.versions[0]!.status, 'validated');

      // Safe delete blocks deleting validated project, forcing archive instead
      const deleteBlocked = await fetch(`${baseUrl}/api/v1/discovery/projects/${projectId}`, {
        method: 'DELETE',
      });
      assert.equal(deleteBlocked.status, 409);

      const archiveRes = await fetch(
        `${baseUrl}/api/v1/discovery/projects/${projectId}/archive`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      );
      assert.equal(archiveRes.status, 200);
      const archived = (await archiveRes.json()) as { project: DiscoveryProjectDetail };
      assert.equal(archived.project.status, 'archived');
    } finally {
      await close();
    }
  });
});
