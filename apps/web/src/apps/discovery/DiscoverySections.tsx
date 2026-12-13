import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  ApproveDiscoveryGoalRequest,
  BusinessGoalPriority,
  CreateAssumptionRequest,
  CreateRiskRequest,
  CreateStakeholderRequest,
  CreateSuccessMetricRequest,
  DiscoveryConstraintCategory,
  DiscoveryConstraintItem,
  DiscoveryImpactLevel,
  DiscoveryOutcomeItem,
  DiscoveryProjectDetail,
  DiscoveryRiskKind,
  M4DiscoveryHandoff,
  UpdateDiscoveryGoalRequest,
} from '@ois/contracts';
import { KeyValueRow, StatusIndicator, Surface } from '@ois/ui';
import { useTranslation } from '../../i18n/index.ts';
import {
  getCertaintyTranslationKey,
  getGoalStatusTone,
  getGoalStatusTranslationKey,
  getOriginTranslationKey,
  getValidationStatusTone,
  getValidationStatusTranslationKey,
  type DiscoveryStageId,
} from './DiscoveryWorkspaceUtils.ts';

export type GoalDraftState = Required<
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
>;

export interface DiscoverySectionsProps {
  project: DiscoveryProjectDetail;
  stage: DiscoveryStageId;
  draft: GoalDraftState;
  isArchived: boolean;
  isBusy: boolean;
  isValidating: boolean;
  isApproving: boolean;
  handoffPayload: M4DiscoveryHandoff | null;
  isLoadingHandoff: boolean;
  onChangeDraft: (patch: Partial<GoalDraftState>) => void;
  onAddStakeholder: (input: CreateStakeholderRequest) => Promise<void>;
  onToggleStakeholderCertainty: (stakeholderId: string, nextCertainty: 'confirmed_fact' | 'assumption') => Promise<void>;
  onDeleteStakeholder: (stakeholderId: string) => Promise<void>;
  onAddMetric: (input: CreateSuccessMetricRequest) => Promise<void>;
  onDeleteMetric: (metricId: string) => Promise<void>;
  onAddAssumption: (input: CreateAssumptionRequest) => Promise<void>;
  onToggleAssumptionValidated: (assumptionId: string, validated: boolean) => Promise<void>;
  onDeleteAssumption: (assumptionId: string) => Promise<void>;
  onAddRisk: (input: CreateRiskRequest) => Promise<void>;
  onDeleteRisk: (riskId: string) => Promise<void>;
  onRunValidation: (aiAssisted: boolean) => Promise<void>;
  onApproveGoal: (input: ApproveDiscoveryGoalRequest) => Promise<void>;
  onLoadHandoff: () => Promise<void>;
  onHideHandoff: () => void;
}

function createLocalItemId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}`;
}

export function DiscoverySections({
  project,
  stage,
  draft,
  isArchived,
  isBusy,
  isValidating,
  isApproving,
  handoffPayload,
  isLoadingHandoff,
  onChangeDraft,
  onAddStakeholder,
  onToggleStakeholderCertainty,
  onDeleteStakeholder,
  onAddMetric,
  onDeleteMetric,
  onAddAssumption,
  onToggleAssumptionValidated,
  onDeleteAssumption,
  onAddRisk,
  onDeleteRisk,
  onRunValidation,
  onApproveGoal,
  onLoadHandoff,
  onHideHandoff,
}: DiscoverySectionsProps) {
  const { t, formatDateTime, formatNumber } = useTranslation();
  const goal = project.businessGoal;

  // Outcome inline form state
  const [outcomeTitle, setOutcomeTitle] = useState('');
  const [outcomeDesc, setOutcomeDesc] = useState('');

  // Constraint inline form state
  const [constraintCategory, setConstraintCategory] =
    useState<DiscoveryConstraintCategory>('operational');
  const [constraintDesc, setConstraintDesc] = useState('');

  // Stakeholder inline form state
  const [stakeholderName, setStakeholderName] = useState('');
  const [stakeholderRole, setStakeholderRole] = useState('');
  const [stakeholderInfluence, setStakeholderInfluence] = useState<DiscoveryImpactLevel>('medium');
  const [stakeholderInterest, setStakeholderInterest] = useState<DiscoveryImpactLevel>('medium');
  const [stakeholderNeeds, setStakeholderNeeds] = useState('');
  const [stakeholderConcerns, setStakeholderConcerns] = useState('');

  // Metric inline form state
  const [metricName, setMetricName] = useState('');
  const [metricBaseline, setMetricBaseline] = useState('');
  const [metricTarget, setMetricTarget] = useState('');
  const [metricUnit, setMetricUnit] = useState('');
  const [metricTimeframe, setMetricTimeframe] = useState('');
  const [metricMethod, setMetricMethod] = useState('');

  // Assumption inline form state
  const [assumptionStatement, setAssumptionStatement] = useState('');
  const [assumptionCategory, setAssumptionCategory] = useState('operational');
  const [assumptionImpact, setAssumptionImpact] = useState('');
  const [assumptionValidated, setAssumptionValidated] = useState(false);

  // Risk inline form state
  const [riskKind, setRiskKind] = useState<DiscoveryRiskKind>('risk');
  const [riskTitle, setRiskTitle] = useState('');
  const [riskDesc, setRiskDesc] = useState('');
  const [riskSeverity, setRiskSeverity] = useState<DiscoveryImpactLevel>('medium');
  const [riskLikelihood, setRiskLikelihood] = useState<DiscoveryImpactLevel>('medium');
  const [riskMitigation, setRiskMitigation] = useState('');
  const [riskOwner, setRiskOwner] = useState('');

  // Validation & approval state
  const [includeAiReview, setIncludeAiReview] = useState(true);
  const [approvedBy, setApprovedBy] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [expandedVersionId, setExpandedVersionId] = useState<string | null>(null);

  const handleAddOutcome = (e: FormEvent) => {
    e.preventDefault();
    if (!outcomeTitle.trim() || isArchived) return;
    const nextItem: DiscoveryOutcomeItem = {
      id: createLocalItemId('out'),
      title: outcomeTitle.trim(),
      description: outcomeDesc.trim(),
      origin: 'user',
      certainty: 'confirmed_fact',
    };
    onChangeDraft({ expectedOutcomes: [...draft.expectedOutcomes, nextItem] });
    setOutcomeTitle('');
    setOutcomeDesc('');
  };

  const handleRemoveOutcome = (id: string) => {
    if (isArchived) return;
    onChangeDraft({
      expectedOutcomes: draft.expectedOutcomes.filter((item) => item.id !== id),
    });
  };

  const handleAddConstraint = (e: FormEvent) => {
    e.preventDefault();
    if (!constraintDesc.trim() || isArchived) return;
    const nextItem: DiscoveryConstraintItem = {
      id: createLocalItemId('con'),
      category: constraintCategory,
      description: constraintDesc.trim(),
      origin: 'user',
      certainty: 'confirmed_fact',
    };
    onChangeDraft({ constraints: [...draft.constraints, nextItem] });
    setConstraintDesc('');
  };

  const handleRemoveConstraint = (id: string) => {
    if (isArchived) return;
    onChangeDraft({
      constraints: draft.constraints.filter((item) => item.id !== id),
    });
  };

  const handleStakeholderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stakeholderName.trim() || !stakeholderRole.trim() || isArchived) return;
    await onAddStakeholder({
      name: stakeholderName.trim(),
      role: stakeholderRole.trim(),
      influenceLevel: stakeholderInfluence,
      interestLevel: stakeholderInterest,
      needs: stakeholderNeeds.trim(),
      concerns: stakeholderConcerns.trim(),
      certainty: 'confirmed_fact',
    });
    setStakeholderName('');
    setStakeholderRole('');
    setStakeholderNeeds('');
    setStakeholderConcerns('');
  };

  const handleMetricSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!metricName.trim() || isArchived) return;
    await onAddMetric({
      name: metricName.trim(),
      baseline: metricBaseline.trim(),
      target: metricTarget.trim(),
      unit: metricUnit.trim(),
      timeframe: metricTimeframe.trim(),
      measurementMethod: metricMethod.trim(),
      certainty: 'confirmed_fact',
    });
    setMetricName('');
    setMetricBaseline('');
    setMetricTarget('');
    setMetricUnit('');
    setMetricTimeframe('');
    setMetricMethod('');
  };

  const handleAssumptionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!assumptionStatement.trim() || isArchived) return;
    await onAddAssumption({
      statement: assumptionStatement.trim(),
      category: assumptionCategory.trim() || 'operational',
      impactIfWrong: assumptionImpact.trim(),
      validated: assumptionValidated,
      certainty: assumptionValidated ? 'confirmed_fact' : 'assumption',
    });
    setAssumptionStatement('');
    setAssumptionImpact('');
    setAssumptionValidated(false);
  };

  const handleRiskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!riskTitle.trim() || isArchived) return;
    await onAddRisk({
      kind: riskKind,
      title: riskTitle.trim(),
      description: riskDesc.trim(),
      severity: riskSeverity,
      likelihood: riskLikelihood,
      mitigation: riskMitigation.trim(),
      dependencyOwner: riskOwner.trim(),
      certainty: 'confirmed_fact',
    });
    setRiskTitle('');
    setRiskDesc('');
    setRiskMitigation('');
    setRiskOwner('');
  };

  if (stage === 'overview') {
    return (
      <div className="space-y-4">
        <Surface padding="md" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="sm:col-span-2 block space-y-1.5">
              <span className="text-xs font-medium text-ois-text-secondary">
                {t('discovery.field.goalTitle')}
              </span>
              <input
                type="text"
                dir="auto"
                value={draft.title}
                disabled={isArchived}
                onChange={(e) => onChangeDraft({ title: e.target.value })}
                placeholder={t('discovery.field.goalTitlePlaceholder')}
                className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-ois-text-secondary">
                {t('discovery.field.priority')}
              </span>
              <select
                value={draft.priority}
                disabled={isArchived}
                onChange={(e) =>
                  onChangeDraft({ priority: e.target.value as BusinessGoalPriority })
                }
                className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
              >
                <option value="critical">{t('discovery.priority.critical')}</option>
                <option value="high">{t('discovery.priority.high')}</option>
                <option value="medium">{t('discovery.priority.medium')}</option>
                <option value="low">{t('discovery.priority.low')}</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ois-text-secondary">
              {t('discovery.field.businessContext')}
            </span>
            <textarea
              dir="auto"
              rows={4}
              value={draft.businessContext}
              disabled={isArchived}
              onChange={(e) => onChangeDraft({ businessContext: e.target.value })}
              placeholder={t('discovery.field.businessContextPlaceholder')}
              className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ois-text-secondary">
              {t('discovery.field.currentState')}
            </span>
            <textarea
              dir="auto"
              rows={4}
              value={draft.currentState}
              disabled={isArchived}
              onChange={(e) => onChangeDraft({ currentState: e.target.value })}
              placeholder={t('discovery.field.currentStatePlaceholder')}
              className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
            />
          </label>
        </Surface>
      </div>
    );
  }

  if (stage === 'problem') {
    return (
      <div className="space-y-4">
        <Surface padding="md" className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ois-text-secondary">
              {t('discovery.field.problemStatement')}
            </span>
            <textarea
              dir="auto"
              rows={4}
              value={draft.problemStatement}
              disabled={isArchived}
              onChange={(e) => onChangeDraft({ problemStatement: e.target.value })}
              placeholder={t('discovery.field.problemStatementPlaceholder')}
              className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ois-text-secondary">
              {t('discovery.field.desiredFutureState')}
            </span>
            <textarea
              dir="auto"
              rows={3}
              value={draft.desiredFutureState}
              disabled={isArchived}
              onChange={(e) => onChangeDraft({ desiredFutureState: e.target.value })}
              placeholder={t('discovery.field.desiredFutureStatePlaceholder')}
              className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-ois-text-secondary">
              {t('discovery.field.businessValue')}
            </span>
            <textarea
              dir="auto"
              rows={3}
              value={draft.businessValue}
              disabled={isArchived}
              onChange={(e) => onChangeDraft({ businessValue: e.target.value })}
              placeholder={t('discovery.field.businessValuePlaceholder')}
              className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-2 text-sm text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-60"
            />
          </label>
        </Surface>

        <Surface padding="md" className="space-y-3">
          <h3 className="text-sm font-semibold text-ois-text">{t('discovery.outcomesHeading')}</h3>

          {draft.expectedOutcomes.length === 0 ? (
            <p className="text-xs text-ois-text-muted">{t('discovery.noOutcomes')}</p>
          ) : (
            <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
              {draft.expectedOutcomes.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <p dir="auto" className="text-sm font-medium text-ois-text">
                      {item.title}
                    </p>
                    {item.description && (
                      <p dir="auto" className="text-xs text-ois-text-secondary">
                        {item.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ois-text-muted">
                      <span>{t(getCertaintyTranslationKey(item.certainty))}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(getOriginTranslationKey(item.origin))}</span>
                    </div>
                  </div>
                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOutcome(item.id)}
                      aria-label={t('discovery.removeItem')}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isArchived && (
            <form onSubmit={handleAddOutcome} className="grid gap-2 sm:grid-cols-5 pt-1">
              <input
                type="text"
                dir="auto"
                value={outcomeTitle}
                onChange={(e) => setOutcomeTitle(e.target.value)}
                placeholder={t('discovery.outcomeTitlePlaceholder')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={outcomeDesc}
                onChange={(e) => setOutcomeDesc(e.target.value)}
                placeholder={t('discovery.outcomeDescPlaceholder')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <button
                type="submit"
                disabled={!outcomeTitle.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-ois-border bg-ois-surface px-3 py-1.5 text-xs font-medium text-ois-text hover:bg-ois-surface-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discovery.addOutcome')}</span>
              </button>
            </form>
          )}
        </Surface>
      </div>
    );
  }

  if (stage === 'stakeholders') {
    return (
      <Surface padding="md" className="space-y-4">
        <h3 className="text-sm font-semibold text-ois-text">
          {t('discovery.stakeholdersHeading')}
        </h3>

        {goal.stakeholders.length === 0 ? (
          <p className="text-xs text-ois-text-muted">{t('discovery.noStakeholders')}</p>
        ) : (
          <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
            {goal.stakeholders.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span dir="auto" className="text-sm font-medium text-ois-text">
                      {item.name}
                    </span>
                    <span aria-hidden="true" className="text-ois-text-muted">·</span>
                    <span dir="auto" className="text-xs text-ois-text-secondary">
                      {item.role}
                    </span>
                  </div>
                  {(item.needs || item.concerns) && (
                    <div className="space-y-0.5 text-xs text-ois-text-secondary">
                      {item.needs && (
                        <p dir="auto">
                          {t('discovery.stakeholderNeeds')}: {item.needs}
                        </p>
                      )}
                      {item.concerns && (
                        <p dir="auto">
                          {t('discovery.stakeholderConcerns')}: {item.concerns}
                        </p>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-ois-text-muted">
                    <span>
                      {t('discovery.stakeholderInfluence')}: {t(`discovery.level.${item.influenceLevel}`)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t('discovery.stakeholderInterest')}: {t(`discovery.level.${item.interestLevel}`)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t(getCertaintyTranslationKey(item.certainty))}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t(getOriginTranslationKey(item.origin))}</span>
                  </div>
                </div>

                {!isArchived && (
                  <div className="flex items-center gap-1 shrink-0">
                    {item.certainty !== 'confirmed_fact' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void onToggleStakeholderCertainty(item.id, 'confirmed_fact')
                        }
                        className="rounded border border-ois-border bg-ois-surface-subtle px-2 py-1 text-[11px] font-medium text-ois-text hover:bg-ois-surface-hover"
                      >
                        {t('discovery.acceptAsFact')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeleteStakeholder(item.id)}
                      aria-label={t('discovery.removeItem')}
                      className="inline-flex h-7 w-7 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {!isArchived && (
          <form onSubmit={(e) => void handleStakeholderSubmit(e)} className="grid gap-2.5 sm:grid-cols-2 border-t border-ois-border pt-3">
            <input
              type="text"
              dir="auto"
              value={stakeholderName}
              onChange={(e) => setStakeholderName(e.target.value)}
              placeholder={t('discovery.stakeholderName')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            />
            <input
              type="text"
              dir="auto"
              value={stakeholderRole}
              onChange={(e) => setStakeholderRole(e.target.value)}
              placeholder={t('discovery.stakeholderRole')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            />
            <select
              value={stakeholderInfluence}
              onChange={(e) => setStakeholderInfluence(e.target.value as DiscoveryImpactLevel)}
              aria-label={t('discovery.stakeholderInfluence')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            >
              <option value="high">{t('discovery.stakeholderInfluence')}: {t('discovery.level.high')}</option>
              <option value="medium">{t('discovery.stakeholderInfluence')}: {t('discovery.level.medium')}</option>
              <option value="low">{t('discovery.stakeholderInfluence')}: {t('discovery.level.low')}</option>
            </select>
            <select
              value={stakeholderInterest}
              onChange={(e) => setStakeholderInterest(e.target.value as DiscoveryImpactLevel)}
              aria-label={t('discovery.stakeholderInterest')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            >
              <option value="high">{t('discovery.stakeholderInterest')}: {t('discovery.level.high')}</option>
              <option value="medium">{t('discovery.stakeholderInterest')}: {t('discovery.level.medium')}</option>
              <option value="low">{t('discovery.stakeholderInterest')}: {t('discovery.level.low')}</option>
            </select>
            <input
              type="text"
              dir="auto"
              value={stakeholderNeeds}
              onChange={(e) => setStakeholderNeeds(e.target.value)}
              placeholder={t('discovery.stakeholderNeeds')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            />
            <input
              type="text"
              dir="auto"
              value={stakeholderConcerns}
              onChange={(e) => setStakeholderConcerns(e.target.value)}
              placeholder={t('discovery.stakeholderConcerns')}
              className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
            />
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={isBusy || !stakeholderName.trim() || !stakeholderRole.trim()}
                className="inline-flex items-center gap-1.5 rounded-md bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discovery.addStakeholder')}</span>
              </button>
            </div>
          </form>
        )}
      </Surface>
    );
  }

  if (stage === 'metrics') {
    return (
      <div className="space-y-4">
        <Surface padding="md" className="space-y-4">
          <h3 className="text-sm font-semibold text-ois-text">{t('discovery.metricsHeading')}</h3>

          {goal.successMetrics.length === 0 ? (
            <p className="text-xs text-ois-text-muted">{t('discovery.noMetrics')}</p>
          ) : (
            <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
              {goal.successMetrics.map((metric) => (
                <div key={metric.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <p dir="auto" className="text-sm font-medium text-ois-text">
                      {metric.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ois-text-secondary tabular-nums">
                      {metric.baseline && (
                        <span>
                          {t('discovery.metricBaseline')}: {metric.baseline}
                        </span>
                      )}
                      {metric.target && (
                        <span>
                          {t('discovery.metricTarget')}: {metric.target}
                          {metric.unit ? ` ${metric.unit}` : ''}
                        </span>
                      )}
                      {metric.timeframe && (
                        <span>
                          {t('discovery.metricTimeframe')}: {metric.timeframe}
                        </span>
                      )}
                    </div>
                    {metric.measurementMethod && (
                      <p dir="auto" className="text-xs text-ois-text-muted">
                        {t('discovery.metricMethod')}: {metric.measurementMethod}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ois-text-muted">
                      <span>{t(getCertaintyTranslationKey(metric.certainty))}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(getOriginTranslationKey(metric.origin))}</span>
                    </div>
                  </div>
                  {!isArchived && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeleteMetric(metric.id)}
                      aria-label={t('discovery.removeItem')}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isArchived && (
            <form onSubmit={(e) => void handleMetricSubmit(e)} className="grid gap-2.5 sm:grid-cols-3 border-t border-ois-border pt-3">
              <input
                type="text"
                dir="auto"
                value={metricName}
                onChange={(e) => setMetricName(e.target.value)}
                placeholder={t('discovery.metricName')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={metricUnit}
                onChange={(e) => setMetricUnit(e.target.value)}
                placeholder={t('discovery.metricUnit')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={metricBaseline}
                onChange={(e) => setMetricBaseline(e.target.value)}
                placeholder={t('discovery.metricBaseline')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={metricTarget}
                onChange={(e) => setMetricTarget(e.target.value)}
                placeholder={t('discovery.metricTarget')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={metricTimeframe}
                onChange={(e) => setMetricTimeframe(e.target.value)}
                placeholder={t('discovery.metricTimeframe')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={metricMethod}
                onChange={(e) => setMetricMethod(e.target.value)}
                placeholder={t('discovery.metricMethod')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <button
                type="submit"
                disabled={isBusy || !metricName.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-md bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discovery.addMetric')}</span>
              </button>
            </form>
          )}
        </Surface>

        <Surface padding="md" className="space-y-3">
          <h3 className="text-sm font-semibold text-ois-text">{t('discovery.constraintsHeading')}</h3>

          {draft.constraints.length === 0 ? (
            <p className="text-xs text-ois-text-muted">{t('discovery.noConstraints')}</p>
          ) : (
            <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
              {draft.constraints.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs font-semibold text-ois-text-secondary">
                      {t(`discovery.constraintCategory.${item.category}`)}
                    </div>
                    <p dir="auto" className="text-sm text-ois-text">
                      {item.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ois-text-muted">
                      <span>{t(getCertaintyTranslationKey(item.certainty))}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(getOriginTranslationKey(item.origin))}</span>
                    </div>
                  </div>
                  {!isArchived && (
                    <button
                      type="button"
                      onClick={() => handleRemoveConstraint(item.id)}
                      aria-label={t('discovery.removeItem')}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isArchived && (
            <form onSubmit={handleAddConstraint} className="grid gap-2 sm:grid-cols-5 pt-1">
              <select
                value={constraintCategory}
                onChange={(e) => setConstraintCategory(e.target.value as DiscoveryConstraintCategory)}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              >
                <option value="budget">{t('discovery.constraintCategory.budget')}</option>
                <option value="timeline">{t('discovery.constraintCategory.timeline')}</option>
                <option value="technical">{t('discovery.constraintCategory.technical')}</option>
                <option value="regulatory">{t('discovery.constraintCategory.regulatory')}</option>
                <option value="operational">{t('discovery.constraintCategory.operational')}</option>
                <option value="other">{t('discovery.constraintCategory.other')}</option>
              </select>
              <input
                type="text"
                dir="auto"
                value={constraintDesc}
                onChange={(e) => setConstraintDesc(e.target.value)}
                placeholder={t('discovery.constraintDescPlaceholder')}
                className="sm:col-span-3 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <button
                type="submit"
                disabled={!constraintDesc.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-ois-border bg-ois-surface px-3 py-1.5 text-xs font-medium text-ois-text hover:bg-ois-surface-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discovery.addConstraint')}</span>
              </button>
            </form>
          )}
        </Surface>
      </div>
    );
  }

  if (stage === 'risks') {
    return (
      <div className="space-y-4">
        <Surface padding="md" className="space-y-4">
          <h3 className="text-sm font-semibold text-ois-text">
            {t('discovery.assumptionsHeading')}
          </h3>

          {goal.assumptions.length === 0 ? (
            <p className="text-xs text-ois-text-muted">{t('discovery.noAssumptions')}</p>
          ) : (
            <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
              {goal.assumptions.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <p dir="auto" className="text-sm font-medium text-ois-text">
                      {item.statement}
                    </p>
                    {item.impactIfWrong && (
                      <p dir="auto" className="text-xs text-ois-text-secondary">
                        {t('discovery.assumptionImpact')}: {item.impactIfWrong}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ois-text-muted">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={item.validated ? 'text-ois-status-healthy font-medium' : 'text-ois-status-attention font-medium'}>
                        {item.validated
                          ? t('discovery.assumptionValidated')
                          : t('discovery.assumptionUnvalidated')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{t(getCertaintyTranslationKey(item.certainty))}</span>
                    </div>
                  </div>

                  {!isArchived && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onToggleAssumptionValidated(item.id, !item.validated)}
                        className="rounded border border-ois-border bg-ois-surface-subtle px-2 py-1 text-[11px] font-medium text-ois-text hover:bg-ois-surface-hover"
                      >
                        {item.validated
                          ? t('discovery.assumptionUnvalidated')
                          : t('discovery.assumptionValidated')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onDeleteAssumption(item.id)}
                        aria-label={t('discovery.removeItem')}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isArchived && (
            <form onSubmit={(e) => void handleAssumptionSubmit(e)} className="grid gap-2.5 sm:grid-cols-2 border-t border-ois-border pt-3">
              <input
                type="text"
                dir="auto"
                value={assumptionStatement}
                onChange={(e) => setAssumptionStatement(e.target.value)}
                placeholder={t('discovery.assumptionStatement')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={assumptionCategory}
                onChange={(e) => setAssumptionCategory(e.target.value)}
                placeholder={t('discovery.assumptionCategory')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={assumptionImpact}
                onChange={(e) => setAssumptionImpact(e.target.value)}
                placeholder={t('discovery.assumptionImpact')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-ois-text-secondary">
                  <input
                    type="checkbox"
                    checked={assumptionValidated}
                    onChange={(e) => setAssumptionValidated(e.target.checked)}
                    className="rounded border-ois-border"
                  />
                  <span>{t('discovery.assumptionValidated')}</span>
                </label>
                <button
                  type="submit"
                  disabled={isBusy || !assumptionStatement.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('discovery.addAssumption')}</span>
                </button>
              </div>
            </form>
          )}
        </Surface>

        <Surface padding="md" className="space-y-4">
          <h3 className="text-sm font-semibold text-ois-text">{t('discovery.risksHeading')}</h3>

          {goal.risks.length === 0 ? (
            <p className="text-xs text-ois-text-muted">{t('discovery.noRisks')}</p>
          ) : (
            <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
              {goal.risks.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 p-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-ois-text-secondary">
                        {t(`discovery.riskKind.${item.kind}`)}
                      </span>
                      <span aria-hidden="true" className="text-ois-text-muted">·</span>
                      <span dir="auto" className="text-sm font-medium text-ois-text">
                        {item.title}
                      </span>
                    </div>
                    {item.description && (
                      <p dir="auto" className="text-xs text-ois-text-secondary">
                        {item.description}
                      </p>
                    )}
                    {item.mitigation && (
                      <p dir="auto" className="text-xs text-ois-text-muted">
                        {t('discovery.riskMitigation')}: {item.mitigation}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ois-text-muted">
                      <span>
                        {t('discovery.riskSeverity')}: {t(`discovery.level.${item.severity}`)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t('discovery.riskLikelihood')}: {t(`discovery.level.${item.likelihood}`)}
                      </span>
                      {item.dependencyOwner && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('discovery.riskDependencyOwner')}: {item.dependencyOwner}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{t(getCertaintyTranslationKey(item.certainty))}</span>
                    </div>
                  </div>

                  {!isArchived && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onDeleteRisk(item.id)}
                      aria-label={t('discovery.removeItem')}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {!isArchived && (
            <form onSubmit={(e) => void handleRiskSubmit(e)} className="grid gap-2.5 sm:grid-cols-3 border-t border-ois-border pt-3">
              <select
                value={riskKind}
                onChange={(e) => setRiskKind(e.target.value as DiscoveryRiskKind)}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              >
                <option value="risk">{t('discovery.riskKind.risk')}</option>
                <option value="dependency">{t('discovery.riskKind.dependency')}</option>
              </select>
              <input
                type="text"
                dir="auto"
                value={riskTitle}
                onChange={(e) => setRiskTitle(e.target.value)}
                placeholder={t('discovery.riskTitle')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={riskDesc}
                onChange={(e) => setRiskDesc(e.target.value)}
                placeholder={t('discovery.riskDescription')}
                className="sm:col-span-3 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <select
                value={riskSeverity}
                onChange={(e) => setRiskSeverity(e.target.value as DiscoveryImpactLevel)}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              >
                <option value="high">{t('discovery.riskSeverity')}: {t('discovery.level.high')}</option>
                <option value="medium">{t('discovery.riskSeverity')}: {t('discovery.level.medium')}</option>
                <option value="low">{t('discovery.riskSeverity')}: {t('discovery.level.low')}</option>
              </select>
              <select
                value={riskLikelihood}
                onChange={(e) => setRiskLikelihood(e.target.value as DiscoveryImpactLevel)}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              >
                <option value="high">{t('discovery.riskLikelihood')}: {t('discovery.level.high')}</option>
                <option value="medium">{t('discovery.riskLikelihood')}: {t('discovery.level.medium')}</option>
                <option value="low">{t('discovery.riskLikelihood')}: {t('discovery.level.low')}</option>
              </select>
              <input
                type="text"
                dir="auto"
                value={riskOwner}
                onChange={(e) => setRiskOwner(e.target.value)}
                placeholder={t('discovery.riskDependencyOwner')}
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={riskMitigation}
                onChange={(e) => setRiskMitigation(e.target.value)}
                placeholder={t('discovery.riskMitigation')}
                className="sm:col-span-2 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <button
                type="submit"
                disabled={isBusy || !riskTitle.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-md bg-ois-accent px-3 py-1.5 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discovery.addRisk')}</span>
              </button>
            </form>
          )}
        </Surface>
      </div>
    );
  }

  if (stage === 'validation') {
    const report = project.latestValidation;
    const passedChecks = report ? report.checks.filter((c) => c.passed).length : 0;
    const totalChecks = report ? report.checks.length : 9;
    const canApprove =
      !isArchived &&
      goal.status !== 'validated' &&
      Boolean(report) &&
      report?.missingInformation.every((i) => i.severity !== 'blocking') &&
      report?.conflictingInformation.every((i) => i.severity !== 'blocking');

    return (
      <div className="space-y-4">
        <Surface padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-ois-text">
                {t('discovery.validationHeading')}
              </h3>
              {report && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ois-text-muted tabular-nums">
                  <StatusIndicator
                    tone={getValidationStatusTone(report.status)}
                    label={t(getValidationStatusTranslationKey(report.status))}
                  />
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('discovery.validationChecksSummary', {
                      passed: formatNumber(passedChecks),
                      total: formatNumber(totalChecks),
                    })}
                  </span>
                </div>
              )}
            </div>

            {!isArchived && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs text-ois-text-secondary">
                  <input
                    type="checkbox"
                    checked={includeAiReview}
                    onChange={(e) => setIncludeAiReview(e.target.checked)}
                    className="rounded border-ois-border"
                  />
                  <span>{t('discovery.validationAiToggle')}</span>
                </label>

                <button
                  type="button"
                  disabled={isValidating || isBusy}
                  onClick={() => void onRunValidation(includeAiReview)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text hover:bg-ois-surface-hover disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-ois-accent" aria-hidden="true" />
                  <span>
                    {isValidating ? t('discovery.validating') : t('discovery.runValidation')}
                  </span>
                </button>
              </div>
            )}
          </div>

          {!report ? (
            <p className="text-xs leading-relaxed text-ois-text-muted">
              {t('discovery.noValidationYet')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-3">
                {report.checks.map((check) => (
                  <div
                    key={check.dimension}
                    className="rounded-md border border-ois-border bg-ois-surface-subtle p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ois-text">{check.dimension}</span>
                      {check.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ois-status-healthy" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-ois-status-critical" aria-hidden="true" />
                      )}
                    </div>
                    <p dir="auto" className="mt-1 text-[11px] text-ois-text-secondary leading-snug">
                      {check.summary}
                    </p>
                  </div>
                ))}
              </div>

              {report.missingInformation.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-ois-status-critical">
                    {t('discovery.missingInfoHeading')}
                  </h4>
                  <ul className="space-y-1 text-xs text-ois-text-secondary">
                    {report.missingInformation.map((item) => (
                      <li key={item.id} className="rounded border border-ois-border bg-ois-surface-subtle px-3 py-2">
                        <div className="font-medium text-ois-text" dir="auto">
                          {item.message}
                        </div>
                        {item.recommendation && (
                          <div className="mt-0.5 text-[11px] text-ois-text-muted" dir="auto">
                            {item.recommendation}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report.conflictingInformation.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-ois-status-attention">
                    {t('discovery.conflictsHeading')}
                  </h4>
                  <ul className="space-y-1 text-xs text-ois-text-secondary">
                    {report.conflictingInformation.map((item) => (
                      <li key={item.id} className="rounded border border-ois-border bg-ois-surface-subtle px-3 py-2">
                        <div className="font-medium text-ois-text" dir="auto">
                          {item.message}
                        </div>
                        {item.recommendation && (
                          <div className="mt-0.5 text-[11px] text-ois-text-muted" dir="auto">
                            {item.recommendation}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report.improvementSuggestions.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-ois-text-secondary">
                    {t('discovery.improvementsHeading')}
                  </h4>
                  <ul className="space-y-1 text-xs text-ois-text-secondary">
                    {report.improvementSuggestions.map((item) => (
                      <li key={item.id} className="rounded border border-ois-border-subtle px-3 py-2">
                        <div dir="auto" className="text-ois-text">
                          {item.message}
                        </div>
                        {item.recommendation && (
                          <div dir="auto" className="mt-0.5 text-[11px] text-ois-text-muted">
                            {item.recommendation}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report.unresolvedQuestions.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-ois-text-secondary">
                    {t('discovery.unresolvedQuestionsHeading')}
                  </h4>
                  <ul className="list-disc ps-5 space-y-1 text-xs text-ois-text-secondary">
                    {report.unresolvedQuestions.map((question, idx) => (
                      <li key={idx} dir="auto">
                        {question}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Surface>

        {/* Business Goal Summary & Human Approval */}
        <Surface padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ois-text">
              {t('discovery.previewHeading')}
            </h3>
            <StatusIndicator
              tone={getGoalStatusTone(goal.status)}
              label={t(getGoalStatusTranslationKey(goal.status))}
            />
          </div>

          <div className="divide-y divide-ois-border-subtle rounded-md border border-ois-border px-3">
            <KeyValueRow
              label={t('discovery.field.goalTitle')}
              value={goal.title || '—'}
            />
            <KeyValueRow
              label={t('discovery.field.priority')}
              value={t(`discovery.priority.${goal.priority}`)}
            />
            <KeyValueRow
              label={t('discovery.outcomesHeading')}
              value={formatNumber(goal.expectedOutcomes.length)}
            />
            <KeyValueRow
              label={t('discovery.stakeholdersHeading')}
              value={formatNumber(goal.stakeholders.length)}
            />
            <KeyValueRow
              label={t('discovery.metricsHeading')}
              value={formatNumber(goal.successMetrics.length)}
            />
            <KeyValueRow
              label={t('discovery.constraintsHeading')}
              value={formatNumber(goal.constraints.length)}
            />
            <KeyValueRow
              label={t('discovery.assumptionsHeading')}
              value={formatNumber(goal.assumptions.length)}
            />
            <KeyValueRow
              label={t('discovery.risksHeading')}
              value={formatNumber(goal.risks.length)}
            />
          </div>

          {goal.status === 'validated' && goal.approvedAt ? (
            <div className="rounded-md border border-ois-border bg-ois-surface-subtle p-3 text-xs font-medium text-ois-status-healthy">
              {t('discovery.approvedBanner', {
                version: formatNumber(goal.version),
                date: formatDateTime(goal.approvedAt),
              })}
            </div>
          ) : !isArchived ? (
            <div className="space-y-3 border-t border-ois-border pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-ois-text-secondary">
                    {t('discovery.approvedByLabel')}
                  </span>
                  <input
                    type="text"
                    dir="auto"
                    value={approvedBy}
                    onChange={(e) => setApprovedBy(e.target.value)}
                    placeholder={t('discovery.approvedByPlaceholder')}
                    className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-ois-text-secondary">
                    {t('discovery.approvalNotesLabel')}
                  </span>
                  <input
                    type="text"
                    dir="auto"
                    value={approvalNotes}
                    onChange={(e) => setApprovalNotes(e.target.value)}
                    placeholder={t('discovery.approvalNotesPlaceholder')}
                    className="w-full rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={!canApprove || isApproving || isBusy}
                  onClick={() =>
                    void onApproveGoal({
                      ...(approvedBy.trim() ? { approvedBy: approvedBy.trim() } : {}),
                      ...(approvalNotes.trim() ? { approvalNotes: approvalNotes.trim() } : {}),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-ois-accent px-4 py-2 text-xs font-semibold text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isApproving ? t('discovery.approving') : t('discovery.approveButton')}
                  </span>
                </button>
              </div>
            </div>
          ) : null}
        </Surface>

        {/* M4 Consultation & Blueprint Handoff */}
        <Surface padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ois-text">
                {t('discovery.m4HandoffHeading')}
              </h3>
              <p className="mt-0.5 text-xs text-ois-text-muted">
                {goal.status === 'validated'
                  ? t('discovery.m4HandoffReady')
                  : t('discovery.m4HandoffNotReady')}
              </p>
            </div>
            {goal.status === 'validated' && (
              <button
                type="button"
                disabled={isLoadingHandoff}
                onClick={() =>
                  handoffPayload ? onHideHandoff() : void onLoadHandoff()
                }
                className="rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1.5 text-xs font-medium text-ois-text hover:bg-ois-surface-hover"
              >
                {handoffPayload ? t('discovery.hideHandoff') : t('discovery.inspectHandoff')}
              </button>
            )}
          </div>

          {handoffPayload && (
            <pre
              dir="ltr"
              className="max-h-72 overflow-auto rounded-md border border-ois-border bg-ois-bg p-3 text-[11px] font-mono text-ois-text-secondary"
            >
              {JSON.stringify(handoffPayload, null, 2)}
            </pre>
          )}
        </Surface>
      </div>
    );
  }

  // Versions Stage
  return (
    <Surface padding="md" className="space-y-4">
      <h3 className="text-sm font-semibold text-ois-text">{t('discovery.versionsHeading')}</h3>

      {project.versions.length === 0 ? (
        <p className="text-xs text-ois-text-muted">{t('discovery.noVersions')}</p>
      ) : (
        <div className="divide-y divide-ois-border-subtle border border-ois-border rounded-md">
          {project.versions.map((ver) => {
            const isExpanded = expandedVersionId === ver.id;
            return (
              <div key={ver.id} className="p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-ois-text tabular-nums">
                      {t('discovery.versionLabel', { version: formatNumber(ver.version) })}
                    </span>
                    <span aria-hidden="true" className="text-ois-text-muted">·</span>
                    <StatusIndicator
                      tone={getGoalStatusTone(ver.status)}
                      label={t(getGoalStatusTranslationKey(ver.status))}
                    />
                    {ver.approvedAt && (
                      <>
                        <span aria-hidden="true" className="text-ois-text-muted">·</span>
                        <span className="text-ois-text-muted tabular-nums">
                          {t('discovery.versionApprovedAt', {
                            date: formatDateTime(ver.approvedAt),
                          })}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedVersionId(isExpanded ? null : ver.id)}
                    className="inline-flex items-center gap-1 text-xs text-ois-text-secondary hover:text-ois-text"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {ver.changeSummary && (
                  <p dir="auto" className="text-xs text-ois-text-secondary">
                    {ver.changeSummary}
                  </p>
                )}

                {isExpanded && (
                  <div className="rounded border border-ois-border-subtle bg-ois-surface-subtle p-3 text-xs space-y-2">
                    <div className="font-medium text-ois-text" dir="auto">
                      {ver.snapshot.title}
                    </div>
                    {ver.snapshot.problemStatement && (
                      <p dir="auto" className="text-ois-text-secondary">
                        {ver.snapshot.problemStatement}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 text-[11px] text-ois-text-muted tabular-nums">
                      <span>
                        {t('discovery.stakeholdersHeading')}: {formatNumber(ver.snapshot.stakeholders.length)}
                      </span>
                      <span>
                        {t('discovery.metricsHeading')}: {formatNumber(ver.snapshot.successMetrics.length)}
                      </span>
                      <span>
                        {t('discovery.assumptionsHeading')}: {formatNumber(ver.snapshot.assumptions.length)}
                      </span>
                      <span>
                        {t('discovery.risksHeading')}: {formatNumber(ver.snapshot.risks.length)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Surface>
  );
}
