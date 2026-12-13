import { z } from 'zod';
import { ChiefAiConversationDetailSchema } from './chief-ai.ts';

export const DiscoveryProjectStatusSchema = z.enum([
  'active',
  'in_review',
  'validated',
  'archived',
]);
export type DiscoveryProjectStatus = z.infer<typeof DiscoveryProjectStatusSchema>;

export const BusinessGoalStatusSchema = z.enum([
  'draft',
  'in_review',
  'validated',
  'archived',
]);
export type BusinessGoalStatus = z.infer<typeof BusinessGoalStatusSchema>;

export const BusinessGoalPrioritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export type BusinessGoalPriority = z.infer<typeof BusinessGoalPrioritySchema>;

export const DiscoveryItemOriginSchema = z.enum(['user', 'ai_suggested', 'ai_accepted']);
export type DiscoveryItemOrigin = z.infer<typeof DiscoveryItemOriginSchema>;

export const DiscoveryItemCertaintySchema = z.enum([
  'confirmed_fact',
  'assumption',
  'ai_suggestion',
]);
export type DiscoveryItemCertainty = z.infer<typeof DiscoveryItemCertaintySchema>;

export const DiscoveryImpactLevelSchema = z.enum(['high', 'medium', 'low']);
export type DiscoveryImpactLevel = z.infer<typeof DiscoveryImpactLevelSchema>;

export const DiscoveryConstraintCategorySchema = z.enum([
  'budget',
  'timeline',
  'technical',
  'regulatory',
  'operational',
  'other',
]);
export type DiscoveryConstraintCategory = z.infer<typeof DiscoveryConstraintCategorySchema>;

export const DiscoveryRiskKindSchema = z.enum(['risk', 'dependency']);
export type DiscoveryRiskKind = z.infer<typeof DiscoveryRiskKindSchema>;

export const DiscoveryValidationSeveritySchema = z.enum([
  'blocking',
  'warning',
  'recommendation',
]);
export type DiscoveryValidationSeverity = z.infer<typeof DiscoveryValidationSeveritySchema>;

export const DiscoveryValidationStatusSchema = z.enum([
  'incomplete',
  'needs_attention',
  'ready_for_approval',
  'validated',
]);
export type DiscoveryValidationStatus = z.infer<typeof DiscoveryValidationStatusSchema>;

export const DiscoverySectionKeySchema = z.enum([
  'context',
  'problem',
  'stakeholders',
  'outcomes',
  'constraints',
  'metrics',
  'risks',
]);
export type DiscoverySectionKey = z.infer<typeof DiscoverySectionKeySchema>;

export const DiscoveryAiSuggestionTargetSchema = z.enum([
  'goal_field',
  'outcome',
  'constraint',
  'stakeholder',
  'success_metric',
  'assumption',
  'risk',
]);
export type DiscoveryAiSuggestionTarget = z.infer<typeof DiscoveryAiSuggestionTargetSchema>;

export const DiscoveryAiSuggestionStatusSchema = z.enum([
  'pending',
  'accepted',
  'dismissed',
]);
export type DiscoveryAiSuggestionStatus = z.infer<typeof DiscoveryAiSuggestionStatusSchema>;

export const DiscoveryOutcomeItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).default(''),
  origin: DiscoveryItemOriginSchema.default('user'),
  certainty: DiscoveryItemCertaintySchema.default('confirmed_fact'),
});
export type DiscoveryOutcomeItem = z.infer<typeof DiscoveryOutcomeItemSchema>;

export const DiscoveryConstraintItemSchema = z.object({
  id: z.string().min(1),
  category: DiscoveryConstraintCategorySchema.default('operational'),
  description: z.string().trim().min(1).max(1000),
  origin: DiscoveryItemOriginSchema.default('user'),
  certainty: DiscoveryItemCertaintySchema.default('confirmed_fact'),
});
export type DiscoveryConstraintItem = z.infer<typeof DiscoveryConstraintItemSchema>;

export const DiscoveryStakeholderSchema = z.object({
  id: z.string().min(1),
  goalId: z.string().min(1),
  name: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
  influenceLevel: DiscoveryImpactLevelSchema,
  interestLevel: DiscoveryImpactLevelSchema,
  needs: z.string().max(1000),
  concerns: z.string().max(1000),
  origin: DiscoveryItemOriginSchema,
  certainty: DiscoveryItemCertaintySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoveryStakeholder = z.infer<typeof DiscoveryStakeholderSchema>;

export const DiscoverySuccessMetricSchema = z.object({
  id: z.string().min(1),
  goalId: z.string().min(1),
  name: z.string().trim().min(1).max(200),
  baseline: z.string().max(200),
  target: z.string().max(200),
  unit: z.string().max(80),
  timeframe: z.string().max(120),
  measurementMethod: z.string().max(500),
  origin: DiscoveryItemOriginSchema,
  certainty: DiscoveryItemCertaintySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoverySuccessMetric = z.infer<typeof DiscoverySuccessMetricSchema>;

export const DiscoveryAssumptionSchema = z.object({
  id: z.string().min(1),
  goalId: z.string().min(1),
  statement: z.string().trim().min(1).max(1000),
  category: z.string().max(120),
  impactIfWrong: z.string().max(1000),
  validated: z.boolean(),
  origin: DiscoveryItemOriginSchema,
  certainty: DiscoveryItemCertaintySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoveryAssumption = z.infer<typeof DiscoveryAssumptionSchema>;

export const DiscoveryRiskSchema = z.object({
  id: z.string().min(1),
  goalId: z.string().min(1),
  kind: DiscoveryRiskKindSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000),
  severity: DiscoveryImpactLevelSchema,
  likelihood: DiscoveryImpactLevelSchema,
  mitigation: z.string().max(1000),
  dependencyOwner: z.string().max(160),
  origin: DiscoveryItemOriginSchema,
  certainty: DiscoveryItemCertaintySchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoveryRisk = z.infer<typeof DiscoveryRiskSchema>;

export const DiscoveryBusinessGoalSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  version: z.number().int().positive(),
  status: BusinessGoalStatusSchema,
  priority: BusinessGoalPrioritySchema,
  title: z.string(),
  businessContext: z.string(),
  problemStatement: z.string(),
  currentState: z.string(),
  desiredFutureState: z.string(),
  businessValue: z.string(),
  expectedOutcomes: z.array(DiscoveryOutcomeItemSchema),
  constraints: z.array(DiscoveryConstraintItemSchema),
  stakeholders: z.array(DiscoveryStakeholderSchema),
  successMetrics: z.array(DiscoverySuccessMetricSchema),
  assumptions: z.array(DiscoveryAssumptionSchema),
  risks: z.array(DiscoveryRiskSchema),
  approvedAt: z.string().datetime().nullable(),
  approvedBy: z.string().nullable(),
  approvalNotes: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoveryBusinessGoal = z.infer<typeof DiscoveryBusinessGoalSchema>;

export const DiscoveryValidationDimensionSchema = z.enum([
  'problemClarity',
  'outcomeClarity',
  'businessValue',
  'measurability',
  'stakeholderCoverage',
  'constraintsCoverage',
  'assumptionsCoverage',
  'risksCoverage',
  'internalConsistency',
]);
export type DiscoveryValidationDimension = z.infer<typeof DiscoveryValidationDimensionSchema>;

export const DiscoveryValidationCheckSchema = z.object({
  dimension: DiscoveryValidationDimensionSchema,
  passed: z.boolean(),
  severity: DiscoveryValidationSeveritySchema,
  summary: z.string().min(1),
});
export type DiscoveryValidationCheck = z.infer<typeof DiscoveryValidationCheckSchema>;

export const DiscoveryValidationIssueSchema = z.object({
  id: z.string().min(1),
  dimension: DiscoveryValidationDimensionSchema,
  severity: DiscoveryValidationSeveritySchema,
  section: DiscoverySectionKeySchema,
  message: z.string().min(1),
  recommendation: z.string().default(''),
});
export type DiscoveryValidationIssue = z.infer<typeof DiscoveryValidationIssueSchema>;

export const DiscoveryValidationReportSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  goalId: z.string().min(1),
  goalVersion: z.number().int().positive(),
  status: DiscoveryValidationStatusSchema,
  aiAssisted: z.boolean(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  checks: z.array(DiscoveryValidationCheckSchema),
  missingInformation: z.array(DiscoveryValidationIssueSchema),
  conflictingInformation: z.array(DiscoveryValidationIssueSchema),
  improvementSuggestions: z.array(DiscoveryValidationIssueSchema),
  unresolvedQuestions: z.array(z.string()),
  createdAt: z.string().datetime(),
});
export type DiscoveryValidationReport = z.infer<typeof DiscoveryValidationReportSchema>;

export const DiscoveryGoalVersionSnapshotSchema = z.object({
  title: z.string(),
  priority: BusinessGoalPrioritySchema,
  businessContext: z.string(),
  problemStatement: z.string(),
  currentState: z.string(),
  desiredFutureState: z.string(),
  businessValue: z.string(),
  expectedOutcomes: z.array(DiscoveryOutcomeItemSchema),
  constraints: z.array(DiscoveryConstraintItemSchema),
  stakeholders: z.array(DiscoveryStakeholderSchema),
  successMetrics: z.array(DiscoverySuccessMetricSchema),
  assumptions: z.array(DiscoveryAssumptionSchema),
  risks: z.array(DiscoveryRiskSchema),
  validationStatus: DiscoveryValidationStatusSchema.nullable().optional(),
  approvedBy: z.string().nullable().optional(),
  approvalNotes: z.string().nullable().optional(),
});
export type DiscoveryGoalVersionSnapshot = z.infer<typeof DiscoveryGoalVersionSnapshotSchema>;

export const DiscoveryGoalVersionSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  goalId: z.string().min(1),
  version: z.number().int().positive(),
  status: BusinessGoalStatusSchema,
  changeSummary: z.string(),
  snapshot: DiscoveryGoalVersionSnapshotSchema,
  approvedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
});
export type DiscoveryGoalVersion = z.infer<typeof DiscoveryGoalVersionSchema>;

export const DiscoveryGoalFieldKeySchema = z.enum([
  'title',
  'businessContext',
  'problemStatement',
  'currentState',
  'desiredFutureState',
  'businessValue',
  'priority',
]);
export type DiscoveryGoalFieldKey = z.infer<typeof DiscoveryGoalFieldKeySchema>;

export const DiscoveryAiSuggestionSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  targetType: DiscoveryAiSuggestionTargetSchema,
  fieldKey: DiscoveryGoalFieldKeySchema.nullable(),
  summary: z.string().min(1),
  rationale: z.string(),
  proposedData: z.record(z.string(), z.unknown()),
  certainty: z.literal('ai_suggestion'),
  status: DiscoveryAiSuggestionStatusSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type DiscoveryAiSuggestion = z.infer<typeof DiscoveryAiSuggestionSchema>;

export const DiscoverySectionProgressSchema = z.object({
  section: DiscoverySectionKeySchema,
  completed: z.boolean(),
});
export type DiscoverySectionProgress = z.infer<typeof DiscoverySectionProgressSchema>;

export const DiscoveryProgressSummarySchema = z.object({
  completedSections: z.number().int().nonnegative(),
  totalSections: z.number().int().positive(),
  percent: z.number().int().min(0).max(100),
  sections: z.array(DiscoverySectionProgressSchema),
});
export type DiscoveryProgressSummary = z.infer<typeof DiscoveryProgressSummarySchema>;

export const DiscoveryProjectSummarySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  status: DiscoveryProjectStatusSchema,
  conversationId: z.string().nullable(),
  goalTitle: z.string(),
  goalStatus: BusinessGoalStatusSchema,
  goalVersion: z.number().int().positive(),
  priority: BusinessGoalPrioritySchema,
  progress: DiscoveryProgressSummarySchema,
  validationStatus: DiscoveryValidationStatusSchema.nullable(),
  pendingSuggestionCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  archivedAt: z.string().datetime().nullable(),
});
export type DiscoveryProjectSummary = z.infer<typeof DiscoveryProjectSummarySchema>;

export const DiscoveryProjectDetailSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  status: DiscoveryProjectStatusSchema,
  conversationId: z.string().nullable(),
  conversation: ChiefAiConversationDetailSchema.nullable(),
  businessGoal: DiscoveryBusinessGoalSchema,
  progress: DiscoveryProgressSummarySchema,
  latestValidation: DiscoveryValidationReportSchema.nullable(),
  pendingSuggestions: z.array(DiscoveryAiSuggestionSchema),
  versions: z.array(DiscoveryGoalVersionSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  archivedAt: z.string().datetime().nullable(),
});
export type DiscoveryProjectDetail = z.infer<typeof DiscoveryProjectDetailSchema>;

/**
 * Stable typed handoff output consumed by M4 — Consultation & Blueprint.
 */
export const M4DiscoveryHandoffSchema = z.object({
  contractVersion: z.literal('1.0'),
  projectId: z.string().min(1),
  projectTitle: z.string().min(1),
  goalId: z.string().min(1),
  version: z.number().int().positive(),
  validationStatus: z.literal('validated'),
  approvedAt: z.string().datetime(),
  approvedBy: z.string().nullable(),
  approvalNotes: z.string().nullable(),
  businessGoal: z.object({
    title: z.string().min(1),
    priority: BusinessGoalPrioritySchema,
    businessValue: z.string().min(1),
  }),
  businessContext: z.string().min(1),
  problemDefinition: z.object({
    problemStatement: z.string().min(1),
    currentState: z.string(),
  }),
  desiredOutcomes: z.object({
    desiredFutureState: z.string().min(1),
    expectedOutcomes: z.array(DiscoveryOutcomeItemSchema),
  }),
  stakeholders: z.array(DiscoveryStakeholderSchema),
  successCriteria: z.array(DiscoverySuccessMetricSchema),
  constraints: z.array(DiscoveryConstraintItemSchema),
  assumptions: z.array(DiscoveryAssumptionSchema),
  risks: z.array(DiscoveryRiskSchema),
  dependencies: z.array(DiscoveryRiskSchema),
});
export type M4DiscoveryHandoff = z.infer<typeof M4DiscoveryHandoffSchema>;

// Request / Response Contracts

export const DiscoveryProjectListResponseSchema = z.object({
  projects: z.array(DiscoveryProjectSummarySchema),
});
export type DiscoveryProjectListResponse = z.infer<typeof DiscoveryProjectListResponseSchema>;

export const DiscoveryProjectResponseSchema = z.object({
  project: DiscoveryProjectDetailSchema,
});
export type DiscoveryProjectResponse = z.infer<typeof DiscoveryProjectResponseSchema>;

export const CreateDiscoveryProjectRequestSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required.').max(160),
  summary: z.string().trim().max(1000).optional(),
  initialIdea: z.string().trim().max(4000).optional(),
  priority: BusinessGoalPrioritySchema.optional(),
});
export type CreateDiscoveryProjectRequest = z.infer<typeof CreateDiscoveryProjectRequestSchema>;

export const UpdateDiscoveryProjectRequestSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  summary: z.string().trim().max(1000).optional(),
  status: DiscoveryProjectStatusSchema.optional(),
});
export type UpdateDiscoveryProjectRequest = z.infer<typeof UpdateDiscoveryProjectRequestSchema>;

export const DeleteDiscoveryProjectResponseSchema = z.object({
  deleted: z.literal(true),
  id: z.string().min(1),
});
export type DeleteDiscoveryProjectResponse = z.infer<typeof DeleteDiscoveryProjectResponseSchema>;

export const UpdateDiscoveryGoalRequestSchema = z.object({
  title: z.string().trim().max(200).optional(),
  priority: BusinessGoalPrioritySchema.optional(),
  status: z.enum(['draft', 'in_review']).optional(),
  businessContext: z.string().max(8000).optional(),
  problemStatement: z.string().max(8000).optional(),
  currentState: z.string().max(8000).optional(),
  desiredFutureState: z.string().max(8000).optional(),
  businessValue: z.string().max(8000).optional(),
  expectedOutcomes: z.array(DiscoveryOutcomeItemSchema).max(40).optional(),
  constraints: z.array(DiscoveryConstraintItemSchema).max(40).optional(),
});
export type UpdateDiscoveryGoalRequest = z.infer<typeof UpdateDiscoveryGoalRequestSchema>;

export const CreateStakeholderRequestSchema = z.object({
  name: z.string().trim().min(1, 'Stakeholder name is required.').max(160),
  role: z.string().trim().min(1, 'Stakeholder role is required.').max(160),
  influenceLevel: DiscoveryImpactLevelSchema.default('medium'),
  interestLevel: DiscoveryImpactLevelSchema.default('medium'),
  needs: z.string().trim().max(1000).default(''),
  concerns: z.string().trim().max(1000).default(''),
  certainty: DiscoveryItemCertaintySchema.default('confirmed_fact'),
});
export type CreateStakeholderRequest = z.infer<typeof CreateStakeholderRequestSchema>;

export const UpdateStakeholderRequestSchema = CreateStakeholderRequestSchema.partial();
export type UpdateStakeholderRequest = z.infer<typeof UpdateStakeholderRequestSchema>;

export const CreateSuccessMetricRequestSchema = z.object({
  name: z.string().trim().min(1, 'Metric name is required.').max(200),
  baseline: z.string().trim().max(200).default(''),
  target: z.string().trim().max(200).default(''),
  unit: z.string().trim().max(80).default(''),
  timeframe: z.string().trim().max(120).default(''),
  measurementMethod: z.string().trim().max(500).default(''),
  certainty: DiscoveryItemCertaintySchema.default('confirmed_fact'),
});
export type CreateSuccessMetricRequest = z.infer<typeof CreateSuccessMetricRequestSchema>;

export const UpdateSuccessMetricRequestSchema = CreateSuccessMetricRequestSchema.partial();
export type UpdateSuccessMetricRequest = z.infer<typeof UpdateSuccessMetricRequestSchema>;

export const CreateAssumptionRequestSchema = z.object({
  statement: z.string().trim().min(1, 'Assumption statement is required.').max(1000),
  category: z.string().trim().max(120).default('operational'),
  impactIfWrong: z.string().trim().max(1000).default(''),
  validated: z.boolean().default(false),
  certainty: DiscoveryItemCertaintySchema.default('assumption'),
});
export type CreateAssumptionRequest = z.infer<typeof CreateAssumptionRequestSchema>;

export const UpdateAssumptionRequestSchema = CreateAssumptionRequestSchema.partial();
export type UpdateAssumptionRequest = z.infer<typeof UpdateAssumptionRequestSchema>;

export const CreateRiskRequestSchema = z.object({
  kind: DiscoveryRiskKindSchema.default('risk'),
  title: z.string().trim().min(1, 'Risk or dependency title is required.').max(200),
  description: z.string().trim().max(1000).default(''),
  severity: DiscoveryImpactLevelSchema.default('medium'),
  likelihood: DiscoveryImpactLevelSchema.default('medium'),
  mitigation: z.string().trim().max(1000).default(''),
  dependencyOwner: z.string().trim().max(160).default(''),
  certainty: DiscoveryItemCertaintySchema.default('confirmed_fact'),
});
export type CreateRiskRequest = z.infer<typeof CreateRiskRequestSchema>;

export const UpdateRiskRequestSchema = CreateRiskRequestSchema.partial();
export type UpdateRiskRequest = z.infer<typeof UpdateRiskRequestSchema>;

export const DiscoveryAssistStreamRequestSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message content must not be empty.')
    .max(8000),
  activeSection: DiscoverySectionKeySchema.optional(),
});
export type DiscoveryAssistStreamRequest = z.infer<typeof DiscoveryAssistStreamRequestSchema>;

export const DiscoveryExtractRequestSchema = z.object({
  sourceText: z.string().trim().max(12000).optional(),
  focusSection: DiscoverySectionKeySchema.optional(),
});
export type DiscoveryExtractRequest = z.infer<typeof DiscoveryExtractRequestSchema>;

export const DiscoveryExtractResponseSchema = z.object({
  project: DiscoveryProjectDetailSchema,
  suggestionsAdded: z.number().int().nonnegative(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
});
export type DiscoveryExtractResponse = z.infer<typeof DiscoveryExtractResponseSchema>;

export const AcceptDiscoverySuggestionRequestSchema = z.object({
  proposedData: z.record(z.string(), z.unknown()).optional(),
  certainty: z.enum(['confirmed_fact', 'assumption']).optional(),
});
export type AcceptDiscoverySuggestionRequest = z.infer<
  typeof AcceptDiscoverySuggestionRequestSchema
>;

export const ValidateDiscoveryGoalRequestSchema = z.object({
  aiAssisted: z.boolean().default(true),
});
export type ValidateDiscoveryGoalRequest = z.infer<typeof ValidateDiscoveryGoalRequestSchema>;

export const ApproveDiscoveryGoalRequestSchema = z.object({
  approvedBy: z.string().trim().max(120).optional(),
  approvalNotes: z.string().trim().max(1000).optional(),
});
export type ApproveDiscoveryGoalRequest = z.infer<typeof ApproveDiscoveryGoalRequestSchema>;

export const DiscoveryGoalVersionsResponseSchema = z.object({
  projectId: z.string().min(1),
  versions: z.array(DiscoveryGoalVersionSchema),
});
export type DiscoveryGoalVersionsResponse = z.infer<typeof DiscoveryGoalVersionsResponseSchema>;
