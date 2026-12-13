import type {
  DiscoveryAiSuggestionTarget,
  DiscoveryGoalFieldKey,
  DiscoveryProjectDetail,
  DiscoverySectionKey,
} from '@ois/contracts';
import type { AiGateway } from '../ai-gateway/index.ts';

export interface DiscoverySuggestionCandidate {
  targetType: DiscoveryAiSuggestionTarget;
  fieldKey: DiscoveryGoalFieldKey | null;
  summary: string;
  rationale: string;
  proposedData: Record<string, unknown>;
}

export interface DiscoveryExtractionResult {
  candidates: DiscoverySuggestionCandidate[];
  provider: string;
  model: string;
}

export function buildDiscoveryChiefAiSystemPrompt(
  project: DiscoveryProjectDetail,
  activeSection?: DiscoverySectionKey,
): string {
  const goal = project.businessGoal;
  const missingSummary =
    project.latestValidation?.missingInformation
      .slice(0, 4)
      .map((i) => `- [${i.section}] ${i.message}`)
      .join('\n') ?? 'Not yet validated.';

  return [
    'You are Chief AI assisting a user inside the OIS Next Discovery & Business Goal workspace.',
    'Help the user clarify their business context, root problems, stakeholders, measurable success criteria, constraints, assumptions, and risks.',
    'Strict Rules:',
    '1. Ground every observation in the user project details and conversation below. NEVER fabricate company facts, budgets, or metrics.',
    '2. Distinguish clearly between confirmed facts provided by the user, assumptions that need verification, and your AI suggestions.',
    '3. Ask focused clarifying questions when key Business Goal criteria are missing or internally inconsistent.',
    '4. Respond in the same language as the user (Persian when addressed in Persian, English when addressed in English).',
    '',
    `Current Discovery Project: "${project.title}" (Goal v${goal.version}, Status: ${goal.status}, Priority: ${goal.priority})`,
    activeSection ? `User Active Workspace Section: ${activeSection}` : '',
    `Goal Title: ${goal.title || '(unset)'}`,
    `Business Context: ${goal.businessContext || '(unset)'}`,
    `Problem Statement: ${goal.problemStatement || '(unset)'}`,
    `Current State: ${goal.currentState || '(unset)'}`,
    `Desired Future State: ${goal.desiredFutureState || '(unset)'}`,
    `Business Value: ${goal.businessValue || '(unset)'}`,
    `Counts: ${goal.stakeholders.length} stakeholders, ${goal.expectedOutcomes.length} outcomes, ${goal.constraints.length} constraints, ${goal.successMetrics.length} metrics, ${goal.assumptions.length} assumptions, ${goal.risks.length} risks/dependencies.`,
    'Known Validation Gaps:',
    missingSummary,
  ]
    .filter(Boolean)
    .join('\n');
}

function extractSentences(text: string): string[] {
  return text
    .split(/[\n.!؟?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
}

function deterministicMockExtract(params: {
  project: DiscoveryProjectDetail;
  sourceText: string;
  focusSection?: DiscoverySectionKey;
}): DiscoverySuggestionCandidate[] {
  const sentences = extractSentences(params.sourceText);
  if (sentences.length === 0) {
    return [];
  }

  const goal = params.project.businessGoal;
  const candidates: DiscoverySuggestionCandidate[] = [];
  const wants = (section: DiscoverySectionKey) =>
    !params.focusSection || params.focusSection === section;

  const findMatchingSentence = (pattern: RegExp): string | undefined =>
    sentences.find((line) => pattern.test(line));

  if (wants('problem') && !goal.problemStatement.trim()) {
    const problemLine =
      findMatchingSentence(/\b(problem|bottleneck|delay|error|manual|slow|issue|fail|cost)\b|مشکل|تاخیر|خطا|دستی/i) ??
      sentences[0];
    if (problemLine) {
      candidates.push({
        targetType: 'goal_field',
        fieldKey: 'problemStatement',
        summary: 'Suggested Problem Statement from discovery notes',
        rationale: 'Derived from user-stated bottleneck/problem description.',
        proposedData: { value: problemLine },
      });
    }
  }

  if (wants('context') && !goal.businessContext.trim()) {
    const contextLine =
      findMatchingSentence(/\b(company|team|department|market|customer|operations|organization|unit)\b|سازمان|تیم|مشتری|بازار|عملیات/i) ??
      sentences[0];
    if (contextLine) {
      candidates.push({
        targetType: 'goal_field',
        fieldKey: 'businessContext',
        summary: 'Suggested Business Context from discovery notes',
        rationale: 'Captures organizational context stated in the conversation.',
        proposedData: { value: contextLine },
      });
    }
  }

  if (wants('outcomes') && !goal.desiredFutureState.trim()) {
    const outcomeLine = findMatchingSentence(
      /\b(goal|target|automate|reduce|improve|achieve|future|enable|streamline)\b|هدف|کاهش|بهبود|خودکار/i,
    );
    if (outcomeLine) {
      candidates.push({
        targetType: 'goal_field',
        fieldKey: 'desiredFutureState',
        summary: 'Suggested Desired Future State from discovery notes',
        rationale: 'Reflects the intended future operational state.',
        proposedData: { value: outcomeLine },
      });
    }
  }

  if (wants('metrics')) {
    const metricLine = findMatchingSentence(/(\d+\s*%|\bwithin\s+\d+|\bunder\s+\d+|\bby\s+\d+|\bday|\bhour|\bweek|\bmonth\b|درصد|ساعت|روز|هفته|ماه)/i);
    if (metricLine) {
      const pctMatch = metricLine.match(/(\d+(?:\.\d+)?)\s*%/);
      candidates.push({
        targetType: 'success_metric',
        fieldKey: null,
        summary: 'Suggested Success Metric from quantified target',
        rationale: 'Extracted measurable target mentioned in the source notes.',
        proposedData: {
          name: metricLine.slice(0, 80),
          baseline: '',
          target: pctMatch ? `${pctMatch[1]}%` : 'Target from discovery notes',
          unit: pctMatch ? '%' : 'count',
          timeframe: 'Q1–Q2',
          measurementMethod: 'Operational reporting',
        },
      });
    }
  }

  if (wants('stakeholders')) {
    const stakeholderLine = findMatchingSentence(
      /\b(vp|director|manager|lead|operations|finance|support|engineering|sales|hr|legal|compliance|team)\b|مدیر|عملیات|مالی|پشتیبانی|فنی|فروش/i,
    );
    if (stakeholderLine) {
      const roleMatch = stakeholderLine.match(
        /\b(VP[^,.;]*|Director[^,.;]*|Operations Manager|Product Manager|Finance Lead|Engineering Lead|Support Lead|Operations|Finance|Support|Engineering|Sales|Compliance|مدیر[\s\u200c][^\s,.;]+)\b/i,
      );
      const roleLabel = roleMatch ? roleMatch[0].trim() : 'Operational Stakeholder';
      candidates.push({
        targetType: 'stakeholder',
        fieldKey: null,
        summary: `Suggested Stakeholder: ${roleLabel}`,
        rationale: 'Referenced as a participating or impacted stakeholder in discovery notes.',
        proposedData: {
          name: roleLabel,
          role: roleLabel,
          influenceLevel: 'medium',
          interestLevel: 'high',
          needs: stakeholderLine,
          concerns: '',
        },
      });
    }
  }

  if (wants('constraints')) {
    const constraintLine = findMatchingSentence(
      /\b(budget|cap|limit|deadline|quarter|compliance|regulation|gdpr|cannot|must not|constraint)\b|بودجه|محدودیت|مهلت|الزام|قانون/i,
    );
    if (constraintLine) {
      const category = /budget|cost|بودجه/i.test(constraintLine)
        ? 'budget'
        : /deadline|quarter|week|month|مهلت/i.test(constraintLine)
          ? 'timeline'
          : /compliance|gdpr|regulation|legal|قانون/i.test(constraintLine)
            ? 'regulatory'
            : 'operational';
      candidates.push({
        targetType: 'constraint',
        fieldKey: null,
        summary: `Suggested ${category} constraint`,
        rationale: 'Identified explicit operating boundary from user input.',
        proposedData: {
          category,
          description: constraintLine,
        },
      });
    }
  }

  if (wants('risks')) {
    const riskLine = findMatchingSentence(
      /\b(risk|dependency|depend|blocker|shortage|delay|integration|legacy)\b|ریسک|وابستگی|گلوگاه|تاخیر/i,
    );
    if (riskLine) {
      const isDependency = /\b(depend|dependency|vendor|api|third[- ]party)\b|وابستگی/i.test(
        riskLine,
      );
      candidates.push({
        targetType: 'risk',
        fieldKey: null,
        summary: isDependency
          ? 'Suggested External Dependency'
          : 'Suggested Operational Risk',
        rationale: 'Extracted risk or external dependency noted during discovery.',
        proposedData: {
          kind: isDependency ? 'dependency' : 'risk',
          title: riskLine.slice(0, 90),
          description: riskLine,
          severity: 'medium',
          likelihood: 'medium',
          mitigation: 'Assign owner and review contingency before execution.',
          dependencyOwner: '',
        },
      });
    }

    const assumptionLine = findMatchingSentence(
      /\b(assume|assumption|expect|provided that|if the)\b|فرض|انتظار/i,
    );
    if (assumptionLine) {
      candidates.push({
        targetType: 'assumption',
        fieldKey: null,
        summary: 'Suggested Assumption requiring validation',
        rationale: 'Statements conditional on unverified expectations should be tracked as assumptions.',
        proposedData: {
          statement: assumptionLine,
          category: 'operational',
          impactIfWrong: 'Requires scope or timeline adjustment.',
          validated: false,
        },
      });
    }
  }

  return candidates.slice(0, 8);
}

interface RawAiExtractResponse {
  suggestions?: Array<{
    targetType?: string;
    fieldKey?: string | null;
    summary?: string;
    rationale?: string;
    proposedData?: Record<string, unknown>;
  }>;
}

function parseJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(match ? match[1]!.trim() : trimmed);
}

const VALID_FIELD_KEYS = new Set<DiscoveryGoalFieldKey>([
  'title',
  'businessContext',
  'problemStatement',
  'currentState',
  'desiredFutureState',
  'businessValue',
  'priority',
]);

const VALID_TARGET_TYPES = new Set<DiscoveryAiSuggestionTarget>([
  'goal_field',
  'outcome',
  'constraint',
  'stakeholder',
  'success_metric',
  'assumption',
  'risk',
]);

export async function extractDiscoverySuggestions(params: {
  project: DiscoveryProjectDetail;
  sourceText?: string;
  focusSection?: DiscoverySectionKey;
  gateway: AiGateway;
  signal?: AbortSignal;
}): Promise<DiscoveryExtractionResult> {
  const conversationText = (params.project.conversation?.messages ?? [])
    .filter((m) => m.status === 'completed' && m.content.trim().length > 0)
    .map((m) => `${m.role === 'user' ? 'User' : 'Chief AI'}: ${m.content.trim()}`)
    .join('\n');

  const combinedSource = [params.sourceText?.trim() ?? '', conversationText]
    .filter((part) => part.length > 0)
    .join('\n\n');

  const activeProvider = params.gateway.getActiveProvider();

  if (activeProvider.id === 'mock') {
    const fallbackSource =
      combinedSource ||
      [
        params.project.summary,
        params.project.businessGoal.businessContext,
        params.project.businessGoal.problemStatement,
      ]
        .filter((v) => v.trim().length > 0)
        .join('. ');

    return {
      candidates: deterministicMockExtract({
        project: params.project,
        sourceText: fallbackSource,
        focusSection: params.focusSection,
      }),
      provider: activeProvider.id,
      model: activeProvider.defaultModel,
    };
  }

  if (!combinedSource.trim()) {
    return {
      candidates: [],
      provider: activeProvider.id,
      model: activeProvider.defaultModel,
    };
  }

  const response = await params.gateway.generate({
    requestId: `discovery-extract-${params.project.id}-${Date.now()}`,
    systemPrompt: [
      'Extract structured Discovery & Business Goal suggestions from the source conversation and project state.',
      'Rules:',
      '- Never invent ungrounded metrics, budgets, or stakeholders.',
      '- Only propose additions or refinements supported by the source notes.',
      '- Return strictly valid JSON with shape: {"suggestions":[{"targetType":"goal_field|outcome|constraint|stakeholder|success_metric|assumption|risk","fieldKey":"title|businessContext|problemStatement|currentState|desiredFutureState|businessValue|priority|null","summary":"short title","rationale":"why suggested","proposedData":{...}}]}',
      '- For targetType="goal_field", proposedData must be {"value":"..."}.',
      '- For targetType="outcome", proposedData must be {"title":"...","description":"..."}.',
      '- For targetType="constraint", proposedData must be {"category":"budget|timeline|technical|regulatory|operational|other","description":"..."}.',
      '- For targetType="stakeholder", proposedData must be {"name":"...","role":"...","influenceLevel":"high|medium|low","interestLevel":"high|medium|low","needs":"...","concerns":"..."}.',
      '- For targetType="success_metric", proposedData must be {"name":"...","baseline":"...","target":"...","unit":"...","timeframe":"...","measurementMethod":"..."}.',
      '- For targetType="assumption", proposedData must be {"statement":"...","category":"...","impactIfWrong":"...","validated":false}.',
      '- For targetType="risk", proposedData must be {"kind":"risk|dependency","title":"...","description":"...","severity":"high|medium|low","likelihood":"high|medium|low","mitigation":"...","dependencyOwner":"..."}.',
    ].join('\n'),
    messages: [
      {
        role: 'user',
        content: JSON.stringify({
          focusSection: params.focusSection ?? null,
          currentGoal: {
            title: params.project.businessGoal.title,
            businessContext: params.project.businessGoal.businessContext,
            problemStatement: params.project.businessGoal.problemStatement,
            currentState: params.project.businessGoal.currentState,
            desiredFutureState: params.project.businessGoal.desiredFutureState,
            businessValue: params.project.businessGoal.businessValue,
          },
          sourceNotes: combinedSource.slice(0, 12_000),
        }),
      },
    ],
    maxTokens: 1600,
    signal: params.signal,
  });

  const parsed = parseJsonBlock(response.content) as RawAiExtractResponse;
  const rawList = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];

  const candidates: DiscoverySuggestionCandidate[] = [];
  for (const item of rawList.slice(0, 10)) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const targetType = item.targetType as DiscoveryAiSuggestionTarget;
    if (!VALID_TARGET_TYPES.has(targetType)) {
      continue;
    }
    const fieldKey =
      targetType === 'goal_field' && item.fieldKey && VALID_FIELD_KEYS.has(item.fieldKey as DiscoveryGoalFieldKey)
        ? (item.fieldKey as DiscoveryGoalFieldKey)
        : null;
    if (targetType === 'goal_field' && !fieldKey) {
      continue;
    }
    if (!item.summary || typeof item.summary !== 'string' || !item.proposedData || typeof item.proposedData !== 'object') {
      continue;
    }
    candidates.push({
      targetType,
      fieldKey,
      summary: item.summary.trim().slice(0, 180),
      rationale: typeof item.rationale === 'string' ? item.rationale.trim().slice(0, 500) : '',
      proposedData: item.proposedData,
    });
  }

  return {
    candidates,
    provider: response.provider,
    model: response.model,
  };
}
