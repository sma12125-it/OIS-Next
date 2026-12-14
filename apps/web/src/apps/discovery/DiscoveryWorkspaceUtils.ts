import type {
  BusinessGoalStatus,
  ChiefAiSseEvent,
  DiscoveryBusinessGoal,
  DiscoveryItemCertainty,
  DiscoveryItemOrigin,
  DiscoveryProjectDetail,
  DiscoveryProjectSummary,
  DiscoveryValidationStatus,
  UpdateDiscoveryGoalRequest,
} from '@ois/contracts';
import type { SemanticTone } from '@ois/ui';
import type { TranslationKey } from '../../i18n/index.ts';
import { applyChiefAiSseEventToDetail } from '../chief-ai/ChiefAiApp.tsx';

export type DiscoveryStageId =
  | 'overview'
  | 'problem'
  | 'stakeholders'
  | 'metrics'
  | 'risks'
  | 'validation'
  | 'versions';

export const DISCOVERY_STAGES: readonly DiscoveryStageId[] = [
  'overview',
  'problem',
  'stakeholders',
  'metrics',
  'risks',
  'validation',
  'versions',
];

export const STAGE_TRANSLATION_KEYS: Record<DiscoveryStageId, TranslationKey> = {
  overview: 'discovery.stage.overview',
  problem: 'discovery.stage.problem',
  stakeholders: 'discovery.stage.stakeholders',
  metrics: 'discovery.stage.metrics',
  risks: 'discovery.stage.risks',
  validation: 'discovery.stage.validation',
  versions: 'discovery.stage.versions',
};

export function applyDiscoveryAssistSseEvent(
  project: DiscoveryProjectDetail | null,
  event: ChiefAiSseEvent,
): DiscoveryProjectDetail | null {
  if (!project) {
    return null;
  }

  const nextConversation = applyChiefAiSseEventToDetail(project.conversation, event);
  if (!nextConversation) {
    return project;
  }

  return {
    ...project,
    conversationId: nextConversation.id,
    conversation: nextConversation,
  };
}

export function filterDiscoveryProjects(
  projects: readonly DiscoveryProjectSummary[],
  options: { filter: 'active' | 'archived'; search: string },
): DiscoveryProjectSummary[] {
  const query = options.search.trim().toLowerCase();

  return projects.filter((project) => {
    const isArchived = project.status === 'archived' || project.archivedAt !== null;
    if (options.filter === 'archived' && !isArchived) {
      return false;
    }
    if (options.filter === 'active' && isArchived) {
      return false;
    }

    if (!query) {
      return true;
    }

    return (
      project.title.toLowerCase().includes(query) ||
      project.summary.toLowerCase().includes(query) ||
      project.goalTitle.toLowerCase().includes(query)
    );
  });
}

export function getCertaintyTranslationKey(certainty: DiscoveryItemCertainty): TranslationKey {
  switch (certainty) {
    case 'confirmed_fact':
      return 'discovery.certainty.confirmed_fact';
    case 'assumption':
      return 'discovery.certainty.assumption';
    case 'ai_suggestion':
      return 'discovery.certainty.ai_suggestion';
  }
}

export function getOriginTranslationKey(origin: DiscoveryItemOrigin): TranslationKey {
  switch (origin) {
    case 'user':
      return 'discovery.origin.user';
    case 'ai_suggested':
      return 'discovery.origin.ai_suggested';
    case 'ai_accepted':
      return 'discovery.origin.ai_accepted';
  }
}

export function getGoalStatusTranslationKey(status: BusinessGoalStatus): TranslationKey {
  switch (status) {
    case 'draft':
      return 'discovery.status.draft';
    case 'in_review':
      return 'discovery.status.in_review';
    case 'validated':
      return 'discovery.status.validated';
    case 'archived':
      return 'discovery.status.archived';
  }
}

export function getGoalStatusTone(status: BusinessGoalStatus): SemanticTone {
  switch (status) {
    case 'validated':
      return 'nominal';
    case 'in_review':
      return 'attention';
    case 'draft':
    case 'archived':
      return 'neutral';
  }
}

export function getValidationStatusTranslationKey(
  status: DiscoveryValidationStatus,
): TranslationKey {
  switch (status) {
    case 'incomplete':
      return 'discovery.validationStatus.incomplete';
    case 'needs_attention':
      return 'discovery.validationStatus.needs_attention';
    case 'ready_for_approval':
      return 'discovery.validationStatus.ready_for_approval';
    case 'validated':
      return 'discovery.validationStatus.validated';
  }
}

export function getValidationStatusTone(status: DiscoveryValidationStatus): SemanticTone {
  switch (status) {
    case 'incomplete':
      return 'critical';
    case 'needs_attention':
      return 'attention';
    case 'ready_for_approval':
    case 'validated':
      return 'nominal';
  }
}

export function buildGoalDraftState(
  goal: DiscoveryBusinessGoal,
): Required<
  Pick<
    UpdateDiscoveryGoalRequest,
    | 'title'
    | 'priority'
    | 'businessContext'
    | 'problemStatement'
    | 'currentState'
    | 'desiredFutureState'
    | 'businessValue'
    | 'expectedOutcomes'
    | 'constraints'
  >
> {
  return {
    title: goal.title,
    priority: goal.priority,
    businessContext: goal.businessContext,
    problemStatement: goal.problemStatement,
    currentState: goal.currentState,
    desiredFutureState: goal.desiredFutureState,
    businessValue: goal.businessValue,
    expectedOutcomes: goal.expectedOutcomes,
    constraints: goal.constraints,
  };
}
