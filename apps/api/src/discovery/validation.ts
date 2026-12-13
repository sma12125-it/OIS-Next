import type {
  DiscoveryBusinessGoal,
  DiscoveryValidationCheck,
  DiscoveryValidationDimension,
  DiscoveryValidationIssue,
  DiscoveryValidationStatus,
} from '@ois/contracts';
import type { AiGateway } from '../ai-gateway/index.ts';

export interface DeterministicValidationEvaluation {
  status: Exclude<DiscoveryValidationStatus, 'validated'>;
  checks: DiscoveryValidationCheck[];
  missingInformation: DiscoveryValidationIssue[];
  conflictingInformation: DiscoveryValidationIssue[];
  improvementSuggestions: DiscoveryValidationIssue[];
  unresolvedQuestions: string[];
}

export interface FullValidationEvaluation extends DeterministicValidationEvaluation {
  aiAssisted: boolean;
  provider: string | null;
  model: string | null;
}

function normalizeComparable(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hasMeasurableNumberOrTarget(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  return /\d/.test(trimmed) || trimmed.length >= 3;
}

export function evaluateBusinessGoalRules(
  goal: DiscoveryBusinessGoal,
): DeterministicValidationEvaluation {
  const missingInformation: DiscoveryValidationIssue[] = [];
  const conflictingInformation: DiscoveryValidationIssue[] = [];
  const improvementSuggestions: DiscoveryValidationIssue[] = [];
  const unresolvedQuestions: string[] = [];
  const checks: DiscoveryValidationCheck[] = [];

  const title = goal.title.trim();
  const context = goal.businessContext.trim();
  const problem = goal.problemStatement.trim();
  const currentState = goal.currentState.trim();
  const futureState = goal.desiredFutureState.trim();
  const value = goal.businessValue.trim();

  // 1. Problem clarity
  const problemClear = problem.length >= 20 && currentState.length >= 15;
  checks.push({
    dimension: 'problemClarity',
    passed: problemClear,
    severity: problemClear ? 'recommendation' : 'blocking',
    summary: problemClear
      ? 'Problem statement and current operational baseline are articulated.'
      : 'Problem statement and current state require clearer operational detail.',
  });
  if (problem.length < 20) {
    missingInformation.push({
      id: 'missing-problem-statement',
      dimension: 'problemClarity',
      severity: 'blocking',
      section: 'problem',
      message: 'Problem statement is missing or too brief to establish scope.',
      recommendation: 'Describe the specific bottleneck, root symptom, and who is affected.',
    });
  }
  if (currentState.length < 15) {
    missingInformation.push({
      id: 'missing-current-state',
      dimension: 'problemClarity',
      severity: 'blocking',
      section: 'context',
      message: 'Current state baseline is not sufficiently described.',
      recommendation: 'Document how the process or organization operates today before change.',
    });
  }
  if (context.length < 20) {
    missingInformation.push({
      id: 'missing-business-context',
      dimension: 'problemClarity',
      severity: 'blocking',
      section: 'context',
      message: 'Business context is missing or too brief.',
      recommendation: 'Explain the organizational setting, market drivers, and scope boundaries.',
    });
  }
  if (title.length < 4) {
    missingInformation.push({
      id: 'missing-goal-title',
      dimension: 'problemClarity',
      severity: 'blocking',
      section: 'context',
      message: 'Business Goal title is missing or too short.',
      recommendation: 'Provide a concise, unambiguous title for this Business Goal.',
    });
  }

  // 2. Desired outcomes clarity
  const outcomesClear = futureState.length >= 20 && goal.expectedOutcomes.length >= 1;
  checks.push({
    dimension: 'outcomeClarity',
    passed: outcomesClear,
    severity: outcomesClear ? 'recommendation' : 'blocking',
    summary: outcomesClear
      ? 'Desired future state and expected outcomes are defined.'
      : 'Desired future state and at least one structured expected outcome are needed.',
  });
  if (futureState.length < 20) {
    missingInformation.push({
      id: 'missing-desired-future-state',
      dimension: 'outcomeClarity',
      severity: 'blocking',
      section: 'outcomes',
      message: 'Desired future state is missing or underspecified.',
      recommendation: 'Describe the target operating condition once the goal is achieved.',
    });
  }
  if (goal.expectedOutcomes.length === 0) {
    missingInformation.push({
      id: 'missing-expected-outcomes',
      dimension: 'outcomeClarity',
      severity: 'blocking',
      section: 'outcomes',
      message: 'No structured expected outcomes have been added.',
      recommendation: 'Add at least one concrete outcome aligned with the desired future state.',
    });
  }

  // 3. Business value
  const hasBusinessValue = value.length >= 15;
  checks.push({
    dimension: 'businessValue',
    passed: hasBusinessValue,
    severity: hasBusinessValue ? 'recommendation' : 'blocking',
    summary: hasBusinessValue
      ? 'Business value rationale is articulated.'
      : 'Business value proposition is missing or unclear.',
  });
  if (!hasBusinessValue) {
    missingInformation.push({
      id: 'missing-business-value',
      dimension: 'businessValue',
      severity: 'blocking',
      section: 'problem',
      message: 'Business value is missing or does not justify organizational investment.',
      recommendation: 'Specify cost reduction, revenue impact, risk reduction, or strategic value.',
    });
  }

  // 4. Measurability
  const completeMetrics = goal.successMetrics.filter(
    (m) =>
      m.name.trim().length >= 2 &&
      hasMeasurableNumberOrTarget(m.target) &&
      (m.unit.trim().length > 0 || m.timeframe.trim().length > 0),
  );
  const measurable = completeMetrics.length > 0;
  checks.push({
    dimension: 'measurability',
    passed: measurable,
    severity: measurable ? 'recommendation' : 'blocking',
    summary: measurable
      ? `${completeMetrics.length} measurable success criterion(s) defined.`
      : 'At least one success metric with concrete target and unit/timeframe is required.',
  });
  if (goal.successMetrics.length === 0) {
    missingInformation.push({
      id: 'missing-success-metrics',
      dimension: 'measurability',
      severity: 'blocking',
      section: 'metrics',
      message: 'No success metrics have been defined.',
      recommendation: 'Add at least one measurable KPI with baseline, target, unit, and timeframe.',
    });
  } else if (completeMetrics.length === 0) {
    missingInformation.push({
      id: 'incomplete-success-metrics',
      dimension: 'measurability',
      severity: 'blocking',
      section: 'metrics',
      message: 'Existing success metrics lack concrete target values, units, or timeframes.',
      recommendation: 'Specify measurable target, unit, and evaluation timeframe for each metric.',
    });
  }
  for (const metric of goal.successMetrics) {
    if (!metric.baseline.trim()) {
      improvementSuggestions.push({
        id: `suggest-metric-baseline-${metric.id}`,
        dimension: 'measurability',
        severity: 'recommendation',
        section: 'metrics',
        message: `Metric "${metric.name}" has no current baseline recorded.`,
        recommendation: 'Record the current baseline so progress can be measured objectively.',
      });
    }
  }

  // 5. Stakeholder identification
  const hasStakeholders = goal.stakeholders.length > 0;
  checks.push({
    dimension: 'stakeholderCoverage',
    passed: hasStakeholders,
    severity: hasStakeholders ? 'recommendation' : 'blocking',
    summary: hasStakeholders
      ? `${goal.stakeholders.length} stakeholder(s) identified.`
      : 'Key stakeholders and decision owners must be identified.',
  });
  if (!hasStakeholders) {
    missingInformation.push({
      id: 'missing-stakeholders',
      dimension: 'stakeholderCoverage',
      severity: 'blocking',
      section: 'stakeholders',
      message: 'No stakeholders have been identified.',
      recommendation: 'Identify executive sponsors, operational owners, and affected teams.',
    });
  } else if (
    (goal.priority === 'critical' || goal.priority === 'high') &&
    !goal.stakeholders.some((s) => s.influenceLevel === 'high')
  ) {
    improvementSuggestions.push({
      id: 'suggest-high-influence-stakeholder',
      dimension: 'stakeholderCoverage',
      severity: 'warning',
      section: 'stakeholders',
      message: `Priority is "${goal.priority}" but no high-influence sponsor or owner is listed.`,
      recommendation: 'Identify the decision maker or sponsor with authority to approve resources.',
    });
    unresolvedQuestions.push(
      'Who holds executive sponsorship and final decision authority for this high-priority goal?',
    );
  }

  // 6. Constraints
  const hasConstraints = goal.constraints.length > 0;
  checks.push({
    dimension: 'constraintsCoverage',
    passed: hasConstraints,
    severity: hasConstraints ? 'recommendation' : 'warning',
    summary: hasConstraints
      ? `${goal.constraints.length} constraint(s) documented.`
      : 'No organizational, budget, timeline, or regulatory constraints are listed yet.',
  });
  if (!hasConstraints) {
    missingInformation.push({
      id: 'missing-constraints',
      dimension: 'constraintsCoverage',
      severity: 'warning',
      section: 'constraints',
      message: 'No constraints (budget, timeline, regulatory, technical) are documented.',
      recommendation: 'Document known operating boundaries or confirm none apply.',
    });
    unresolvedQuestions.push(
      'What budget ceiling, delivery deadline, or compliance boundaries govern this initiative?',
    );
  }

  // 7. Assumptions
  const hasAssumptions = goal.assumptions.length > 0;
  const unvalidatedAssumptions = goal.assumptions.filter((a) => !a.validated);
  checks.push({
    dimension: 'assumptionsCoverage',
    passed: hasAssumptions,
    severity: hasAssumptions ? 'recommendation' : 'warning',
    summary: hasAssumptions
      ? `${goal.assumptions.length} assumption(s) captured (${unvalidatedAssumptions.length} unvalidated).`
      : 'Underlying assumptions have not been made explicit.',
  });
  if (!hasAssumptions) {
    improvementSuggestions.push({
      id: 'missing-assumptions',
      dimension: 'assumptionsCoverage',
      severity: 'warning',
      section: 'risks',
      message: 'No key assumptions are documented.',
      recommendation: 'List critical beliefs about customer demand, staffing, or systems.',
    });
  } else if (unvalidatedAssumptions.length > 0) {
    for (const assumption of unvalidatedAssumptions.slice(0, 3)) {
      unresolvedQuestions.push(`How will assumption "${assumption.statement}" be verified before execution?`);
    }
  }

  // 8. Risks & dependencies
  const hasRisksOrDeps = goal.risks.length > 0;
  const unmitigatedHighRisks = goal.risks.filter(
    (r) => r.severity === 'high' && r.mitigation.trim().length < 8,
  );
  checks.push({
    dimension: 'risksCoverage',
    passed: hasRisksOrDeps && unmitigatedHighRisks.length === 0,
    severity: unmitigatedHighRisks.length > 0 ? 'blocking' : hasRisksOrDeps ? 'recommendation' : 'warning',
    summary: !hasRisksOrDeps
      ? 'No risks or external dependencies have been captured.'
      : unmitigatedHighRisks.length > 0
        ? `${unmitigatedHighRisks.length} high-severity risk(s) or dependency(s) lack a mitigation plan.`
        : `${goal.risks.length} risk/dependency item(s) documented with mitigations.`,
  });
  if (!hasRisksOrDeps) {
    missingInformation.push({
      id: 'missing-risks',
      dimension: 'risksCoverage',
      severity: 'warning',
      section: 'risks',
      message: 'No operational risks or external dependencies are recorded.',
      recommendation: 'Record key delivery risks, bottlenecks, and external team/system dependencies.',
    });
  }
  for (const risk of unmitigatedHighRisks) {
    conflictingInformation.push({
      id: `conflict-unmitigated-high-risk-${risk.id}`,
      dimension: 'risksCoverage',
      severity: 'blocking',
      section: 'risks',
      message: `High-severity ${risk.kind} "${risk.title}" has no documented mitigation.`,
      recommendation: 'Define a concrete mitigation or contingency plan before Goal approval.',
    });
  }

  // 9. Internal consistency checks
  if (
    currentState.length >= 10 &&
    futureState.length >= 10 &&
    normalizeComparable(currentState) === normalizeComparable(futureState)
  ) {
    conflictingInformation.push({
      id: 'conflict-identical-states',
      dimension: 'internalConsistency',
      severity: 'blocking',
      section: 'outcomes',
      message: 'Desired future state is identical to the current state.',
      recommendation: 'Clarify what concretely changes between the current state and desired state.',
    });
  }

  const unconfirmedAiItems: string[] = [];
  if (goal.expectedOutcomes.some((o) => o.certainty === 'ai_suggestion')) {
    unconfirmedAiItems.push('expected outcomes');
  }
  if (goal.constraints.some((c) => c.certainty === 'ai_suggestion')) {
    unconfirmedAiItems.push('constraints');
  }
  if (goal.stakeholders.some((s) => s.certainty === 'ai_suggestion')) {
    unconfirmedAiItems.push('stakeholders');
  }
  if (goal.successMetrics.some((m) => m.certainty === 'ai_suggestion')) {
    unconfirmedAiItems.push('success metrics');
  }
  if (unconfirmedAiItems.length > 0) {
    conflictingInformation.push({
      id: 'conflict-unconfirmed-ai-suggestions',
      dimension: 'internalConsistency',
      severity: 'blocking',
      section: 'context',
      message: `Unconfirmed AI suggestion certainty remains in: ${unconfirmedAiItems.join(', ')}.`,
      recommendation: 'Review and mark each item as Confirmed Fact or Assumption before approval.',
    });
  }

  // Check metric baseline === target contradiction
  for (const metric of goal.successMetrics) {
    if (
      metric.baseline.trim().length > 0 &&
      metric.target.trim().length > 0 &&
      normalizeComparable(metric.baseline) === normalizeComparable(metric.target)
    ) {
      conflictingInformation.push({
        id: `conflict-metric-same-target-${metric.id}`,
        dimension: 'internalConsistency',
        severity: 'warning',
        section: 'metrics',
        message: `Metric "${metric.name}" has identical baseline and target ("${metric.target}").`,
        recommendation: 'Verify whether the target represents a real change or maintenance floor.',
      });
    }
  }

  // Check if any assumption marked validated=true still has certainty='ai_suggestion'
  for (const assumption of goal.assumptions) {
    if (assumption.validated && assumption.certainty === 'ai_suggestion') {
      conflictingInformation.push({
        id: `conflict-assumption-certainty-${assumption.id}`,
        dimension: 'internalConsistency',
        severity: 'warning',
        section: 'risks',
        message: `Assumption "${assumption.statement}" is marked validated but still flagged as an unreviewed AI suggestion.`,
        recommendation: 'Promote validated assumptions to Confirmed Fact.',
      });
    }
  }

  const consistencyPassed = !conflictingInformation.some((c) => c.severity === 'blocking');
  checks.push({
    dimension: 'internalConsistency',
    passed: consistencyPassed,
    severity: consistencyPassed ? 'recommendation' : 'blocking',
    summary: consistencyPassed
      ? conflictingInformation.length === 0
        ? 'No internal contradictions detected across goal sections.'
        : `${conflictingInformation.length} minor consistency warning(s) noted.`
      : 'Blocking internal inconsistencies must be resolved before approval.',
  });

  const hasBlocking =
    missingInformation.some((i) => i.severity === 'blocking') ||
    conflictingInformation.some((i) => i.severity === 'blocking');

  const hasWarnings =
    missingInformation.some((i) => i.severity === 'warning') ||
    conflictingInformation.some((i) => i.severity === 'warning');

  const status: Exclude<DiscoveryValidationStatus, 'validated'> = hasBlocking
    ? 'incomplete'
    : hasWarnings
      ? 'needs_attention'
      : 'ready_for_approval';

  return {
    status,
    checks,
    missingInformation,
    conflictingInformation,
    improvementSuggestions,
    unresolvedQuestions,
  };
}

interface AiValidationReviewPayload {
  conflictingObservations?: Array<{ section?: string; message?: string; recommendation?: string }>;
  improvementSuggestions?: Array<{ section?: string; message?: string; recommendation?: string }>;
  unresolvedQuestions?: string[];
}

function parseJsonFromAiContent(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1]!.trim() : trimmed;
  return JSON.parse(candidate);
}

function normalizeSection(raw: string | undefined):
  | 'context'
  | 'problem'
  | 'stakeholders'
  | 'outcomes'
  | 'constraints'
  | 'metrics'
  | 'risks' {
  switch (raw) {
    case 'context':
    case 'problem':
    case 'stakeholders':
    case 'outcomes':
    case 'constraints':
    case 'metrics':
    case 'risks':
      return raw;
    default:
      return 'context';
  }
}

function mapSectionToDimension(
  section: ReturnType<typeof normalizeSection>,
): DiscoveryValidationDimension {
  switch (section) {
    case 'context':
    case 'problem':
      return 'problemClarity';
    case 'outcomes':
      return 'outcomeClarity';
    case 'stakeholders':
      return 'stakeholderCoverage';
    case 'constraints':
      return 'constraintsCoverage';
    case 'metrics':
      return 'measurability';
    case 'risks':
      return 'risksCoverage';
  }
}

export async function runValidationWithOptionalAi(params: {
  goal: DiscoveryBusinessGoal;
  aiAssisted: boolean;
  gateway: AiGateway | null;
  signal?: AbortSignal;
}): Promise<FullValidationEvaluation> {
  const deterministic = evaluateBusinessGoalRules(params.goal);

  if (!params.aiAssisted || !params.gateway) {
    return {
      ...deterministic,
      aiAssisted: false,
      provider: null,
      model: null,
    };
  }

  const activeProvider = params.gateway.getActiveProvider();

  if (activeProvider.id === 'mock') {
    const extraSuggestions: DiscoveryValidationIssue[] = [];
    const extraQuestions: string[] = [...deterministic.unresolvedQuestions];

    if (
      params.goal.successMetrics.length > 0 &&
      params.goal.successMetrics.every((m) => !m.measurementMethod.trim())
    ) {
      extraSuggestions.push({
        id: 'ai-mock-measurement-method',
        dimension: 'measurability',
        severity: 'recommendation',
        section: 'metrics',
        message: 'Success metrics do not yet specify a concrete measurement method or data source.',
        recommendation: 'Clarify which system or audit cadence produces each metric value.',
      });
    }
    if (extraQuestions.length === 0 && deterministic.status !== 'incomplete') {
      extraQuestions.push(
        'Which stakeholder will verify metric attainment after the target timeframe?',
      );
    }

    return {
      ...deterministic,
      improvementSuggestions: [...deterministic.improvementSuggestions, ...extraSuggestions],
      unresolvedQuestions: [...new Set(extraQuestions)],
      aiAssisted: true,
      provider: activeProvider.id,
      model: activeProvider.defaultModel,
    };
  }

  try {
    const response = await params.gateway.generate({
      requestId: `discovery-validate-${params.goal.id}-v${params.goal.version}`,
      systemPrompt: [
        'You are a strict enterprise business analyst reviewing a Business Goal draft for OIS Next.',
        'Evaluate internal consistency, clarity, measurability, stakeholders, constraints, assumptions, and risks.',
        'NEVER invent facts or metrics. Respond strictly with valid JSON matching:',
        '{"conflictingObservations":[{"section":"context|problem|stakeholders|outcomes|constraints|metrics|risks","message":"...","recommendation":"..."}],"improvementSuggestions":[{"section":"...","message":"...","recommendation":"..."}],"unresolvedQuestions":["..."]}',
      ].join('\n'),
      messages: [
        {
          role: 'user',
          content: JSON.stringify({
            title: params.goal.title,
            priority: params.goal.priority,
            businessContext: params.goal.businessContext,
            problemStatement: params.goal.problemStatement,
            currentState: params.goal.currentState,
            desiredFutureState: params.goal.desiredFutureState,
            businessValue: params.goal.businessValue,
            expectedOutcomes: params.goal.expectedOutcomes,
            constraints: params.goal.constraints,
            stakeholders: params.goal.stakeholders,
            successMetrics: params.goal.successMetrics,
            assumptions: params.goal.assumptions,
            risks: params.goal.risks,
          }),
        },
      ],
      maxTokens: 1200,
      signal: params.signal,
    });

    const parsed = parseJsonFromAiContent(response.content) as AiValidationReviewPayload;
    const aiConflicts: DiscoveryValidationIssue[] = (parsed.conflictingObservations ?? [])
      .filter((item) => typeof item.message === 'string' && item.message.trim().length > 0)
      .slice(0, 5)
      .map((item, idx) => {
        const section = normalizeSection(item.section);
        return {
          id: `ai-conflict-${idx + 1}`,
          dimension: mapSectionToDimension(section),
          severity: 'warning',
          section,
          message: item.message!.trim(),
          recommendation: item.recommendation?.trim() ?? '',
        };
      });

    const aiSuggestions: DiscoveryValidationIssue[] = (parsed.improvementSuggestions ?? [])
      .filter((item) => typeof item.message === 'string' && item.message.trim().length > 0)
      .slice(0, 6)
      .map((item, idx) => {
        const section = normalizeSection(item.section);
        return {
          id: `ai-suggestion-${idx + 1}`,
          dimension: mapSectionToDimension(section),
          severity: 'recommendation',
          section,
          message: item.message!.trim(),
          recommendation: item.recommendation?.trim() ?? '',
        };
      });

    const aiQuestions = (parsed.unresolvedQuestions ?? [])
      .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
      .map((q) => q.trim())
      .slice(0, 5);

    return {
      ...deterministic,
      conflictingInformation: [...deterministic.conflictingInformation, ...aiConflicts],
      improvementSuggestions: [...deterministic.improvementSuggestions, ...aiSuggestions],
      unresolvedQuestions: [...new Set([...deterministic.unresolvedQuestions, ...aiQuestions])],
      aiAssisted: true,
      provider: response.provider,
      model: response.model,
    };
  } catch {
    return {
      ...deterministic,
      aiAssisted: false,
      provider: activeProvider.id,
      model: activeProvider.defaultModel,
    };
  }
}
