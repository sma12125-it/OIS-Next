import type {
  DiscoveryBusinessGoal,
  DiscoveryGoalVersionSnapshot,
  DiscoveryProgressSummary,
  DiscoveryProjectDetail,
  DiscoverySectionKey,
  DiscoverySectionProgress,
  DiscoveryValidationStatus,
  M4DiscoveryHandoff,
} from '@ois/contracts';

export function computeDiscoveryProgress(goal: DiscoveryBusinessGoal): DiscoveryProgressSummary {
  const sections: DiscoverySectionProgress[] = [
    {
      section: 'context',
      completed:
        goal.title.trim().length >= 3 &&
        goal.businessContext.trim().length >= 15 &&
        goal.currentState.trim().length >= 10,
    },
    {
      section: 'problem',
      completed:
        goal.problemStatement.trim().length >= 15 &&
        goal.businessValue.trim().length >= 10,
    },
    {
      section: 'stakeholders',
      completed: goal.stakeholders.length > 0,
    },
    {
      section: 'outcomes',
      completed:
        goal.desiredFutureState.trim().length >= 15 ||
        goal.expectedOutcomes.length > 0,
    },
    {
      section: 'constraints',
      completed: goal.constraints.length > 0,
    },
    {
      section: 'metrics',
      completed: goal.successMetrics.some(
        (m) => m.name.trim().length > 0 && m.target.trim().length > 0,
      ),
    },
    {
      section: 'risks',
      completed: goal.risks.length > 0 && goal.assumptions.length > 0,
    },
  ];

  const completedSections = sections.filter((s) => s.completed).length;
  const totalSections = sections.length;
  const percent = Math.round((completedSections / totalSections) * 100);

  return {
    completedSections,
    totalSections,
    percent,
    sections,
  };
}

export function buildGoalVersionSnapshot(
  goal: DiscoveryBusinessGoal,
  validationStatus: DiscoveryValidationStatus | null,
): DiscoveryGoalVersionSnapshot {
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
    stakeholders: goal.stakeholders,
    successMetrics: goal.successMetrics,
    assumptions: goal.assumptions,
    risks: goal.risks,
    validationStatus,
    approvedBy: goal.approvedBy,
    approvalNotes: goal.approvalNotes,
  };
}

export function buildM4HandoffFromProject(
  project: DiscoveryProjectDetail,
): M4DiscoveryHandoff | null {
  const approvedVersion =
    project.businessGoal.status === 'validated' && project.businessGoal.approvedAt
      ? {
          version: project.businessGoal.version,
          approvedAt: project.businessGoal.approvedAt,
          snapshot: buildGoalVersionSnapshot(
            project.businessGoal,
            project.latestValidation?.status ?? 'validated',
          ),
        }
      : project.versions.find((v) => v.status === 'validated' && v.approvedAt);

  if (!approvedVersion || !approvedVersion.approvedAt) {
    return null;
  }

  const snap = approvedVersion.snapshot;
  const risks = snap.risks.filter((r) => r.kind === 'risk');
  const dependencies = snap.risks.filter((r) => r.kind === 'dependency');

  return {
    contractVersion: '1.0',
    projectId: project.id,
    projectTitle: project.title,
    goalId: project.businessGoal.id,
    version: approvedVersion.version,
    validationStatus: 'validated',
    approvedAt: approvedVersion.approvedAt,
    approvedBy: snap.approvedBy ?? null,
    approvalNotes: snap.approvalNotes ?? null,
    businessGoal: {
      title: snap.title || project.title,
      priority: snap.priority,
      businessValue: snap.businessValue,
    },
    businessContext: snap.businessContext,
    problemDefinition: {
      problemStatement: snap.problemStatement,
      currentState: snap.currentState,
    },
    desiredOutcomes: {
      desiredFutureState: snap.desiredFutureState,
      expectedOutcomes: snap.expectedOutcomes,
    },
    stakeholders: snap.stakeholders,
    successCriteria: snap.successMetrics,
    constraints: snap.constraints,
    assumptions: snap.assumptions,
    risks,
    dependencies,
  };
}

export const DISCOVERY_SECTION_ORDER: readonly DiscoverySectionKey[] = [
  'context',
  'problem',
  'stakeholders',
  'outcomes',
  'constraints',
  'metrics',
  'risks',
];
