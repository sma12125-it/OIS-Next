import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  PanelLeft,
  PanelRight,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  AcceptDiscoverySuggestionRequest,
  ApproveDiscoveryGoalRequest,
  ChiefAiStatusResponse,
  CreateAssumptionRequest,
  CreateRiskRequest,
  CreateStakeholderRequest,
  CreateSuccessMetricRequest,
  DiscoveryProjectDetail,
  DiscoveryProjectSummary,
  M4DiscoveryHandoff,
} from '@ois/contracts';
import { StatusIndicator, Surface } from '@ois/ui';
import { useTranslation } from '../../i18n/index.ts';
import {
  defaultChiefAiClient,
  type ChiefAiClient,
} from '../../lib/chiefAiClient.ts';
import {
  DiscoveryClientError,
  defaultDiscoveryClient,
  type DiscoveryClient,
} from '../../lib/discoveryClient.ts';
import { DiscoveryAssistPanel } from './DiscoveryAssistPanel.tsx';
import { DiscoverySections, type GoalDraftState } from './DiscoverySections.tsx';
import {
  applyDiscoveryAssistSseEvent,
  buildGoalDraftState,
  DISCOVERY_STAGES,
  filterDiscoveryProjects,
  getGoalStatusTone,
  getGoalStatusTranslationKey,
  STAGE_TRANSLATION_KEYS,
  type DiscoveryStageId,
} from './DiscoveryWorkspaceUtils.ts';

export interface DiscoveryAppProps {
  discoveryClient?: DiscoveryClient;
  chiefAiClient?: ChiefAiClient;
  initialStatus?: ChiefAiStatusResponse | null;
  initialProjects?: DiscoveryProjectSummary[];
  initialActiveProject?: DiscoveryProjectDetail | null;
  initialStage?: DiscoveryStageId;
  initialError?: { code: string; message: string } | null;
  skipInitialFetch?: boolean;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === 'AbortError'
      : error instanceof Error && error.name === 'AbortError'
  );
}

export function DiscoveryApp({
  discoveryClient = defaultDiscoveryClient,
  chiefAiClient = defaultChiefAiClient,
  initialStatus = null,
  initialProjects = [],
  initialActiveProject = null,
  initialStage = 'overview',
  initialError = null,
  skipInitialFetch = false,
}: DiscoveryAppProps) {
  const { t, formatNumber, translateError } = useTranslation();

  const [chiefAiStatus, setChiefAiStatus] = useState<ChiefAiStatusResponse | null>(initialStatus);
  const [projects, setProjects] = useState<DiscoveryProjectSummary[]>(initialProjects);
  const [activeProject, setActiveProject] =
    useState<DiscoveryProjectDetail | null>(initialActiveProject);
  const [goalDraft, setGoalDraft] = useState<GoalDraftState | null>(() =>
    initialActiveProject ? buildGoalDraftState(initialActiveProject.businessGoal) : null,
  );
  const [isDirty, setIsDirty] = useState(false);

  const [activeStage, setActiveStage] = useState<DiscoveryStageId>(initialStage);
  const [projectFilter, setProjectFilter] = useState<'active' | 'archived'>('active');
  const [projectSearch, setProjectSearch] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isAssistOpen, setIsAssistOpen] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return true;
    }
    return window.matchMedia('(min-width: 768px)').matches;
  });

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(!skipInitialFetch);
  const [isLoadingProject, setIsLoadingProject] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [isStreamingAssist, setIsStreamingAssist] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [busySuggestionId, setBusySuggestionId] = useState<string | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [isLoadingHandoff, setIsLoadingHandoff] = useState(false);
  const [handoffPayload, setHandoffPayload] = useState<M4DiscoveryHandoff | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newInitialIdea, setNewInitialIdea] = useState('');
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);

  const [errorState, setErrorState] = useState<{ code: string; message: string } | null>(
    initialError,
  );

  const assistAbortRef = useRef<AbortController | null>(null);

  const captureError = useCallback((error: unknown, fallbackCode = 'request_failed') => {
    if (error instanceof DiscoveryClientError) {
      setErrorState({ code: error.code, message: error.message });
      return;
    }
    setErrorState({
      code: fallbackCode,
      message: error instanceof Error ? error.message : 'Unexpected request failure.',
    });
  }, []);

  const syncProjectState = useCallback(
    (detail: DiscoveryProjectDetail, options?: { resetDirty?: boolean }) => {
      setActiveProject(detail);
      if (options?.resetDirty ?? true) {
        setGoalDraft(buildGoalDraftState(detail.businessGoal));
        setIsDirty(false);
      }
      setHandoffPayload(null);
      setProjects((prev) => {
        const nextSummary: DiscoveryProjectSummary = {
          id: detail.id,
          title: detail.title,
          summary: detail.summary,
          status: detail.status,
          conversationId: detail.conversationId,
          goalTitle: detail.businessGoal.title,
          goalStatus: detail.businessGoal.status,
          goalVersion: detail.businessGoal.version,
          priority: detail.businessGoal.priority,
          progress: detail.progress,
          validationStatus: detail.latestValidation?.status ?? null,
          pendingSuggestionCount: detail.pendingSuggestions.length,
          createdAt: detail.createdAt,
          updatedAt: detail.updatedAt,
          archivedAt: detail.archivedAt,
        };
        const exists = prev.some((p) => p.id === detail.id);
        return exists
          ? prev.map((p) => (p.id === detail.id ? nextSummary : p))
          : [nextSummary, ...prev];
      });
    },
    [],
  );

  const refreshProjectList = useCallback(async () => {
    const list = await discoveryClient.listProjects(true);
    setProjects(list);
    return list;
  }, [discoveryClient]);

  const loadProject = useCallback(
    async (projectId: string) => {
      setIsLoadingProject(true);
      setErrorState(null);
      setConfirmDeleteProjectId(null);
      try {
        const detail = await discoveryClient.getProject(projectId);
        syncProjectState(detail, { resetDirty: true });
        setIsSidebarOpen(false);
      } catch (error) {
        captureError(error);
      } finally {
        setIsLoadingProject(false);
      }
    },
    [captureError, discoveryClient, syncProjectState],
  );

  const initializeWorkspace = useCallback(async () => {
    setIsLoadingWorkspace(true);
    setErrorState(null);
    try {
      const [statusResult, list] = await Promise.all([
        chiefAiClient.fetchStatus().catch(() => null),
        discoveryClient.listProjects(true),
      ]);
      if (statusResult) {
        setChiefAiStatus(statusResult);
      }
      setProjects(list);

      if (list.length > 0) {
        const preferred =
          list.find((p) => p.status !== 'archived' && p.archivedAt === null) ?? list[0]!;
        const detail = await discoveryClient.getProject(preferred.id);
        syncProjectState(detail, { resetDirty: true });
      } else {
        setActiveProject(null);
        setGoalDraft(null);
      }
    } catch (error) {
      captureError(error);
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, [captureError, chiefAiClient, discoveryClient, syncProjectState]);

  useEffect(() => {
    if (!skipInitialFetch) {
      void initializeWorkspace();
    }
  }, [skipInitialFetch, initializeWorkspace]);

  useEffect(() => {
    return () => {
      assistAbortRef.current?.abort();
    };
  }, []);

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || isMutating) return;

    setIsMutating(true);
    setErrorState(null);
    try {
      const detail = await discoveryClient.createProject({
        title,
        ...(newSummary.trim() ? { summary: newSummary.trim() } : {}),
        ...(newInitialIdea.trim() ? { initialIdea: newInitialIdea.trim() } : {}),
      });
      syncProjectState(detail, { resetDirty: true });
      setNewTitle('');
      setNewSummary('');
      setNewInitialIdea('');
      setShowCreateForm(false);
      setProjectFilter('active');
      setActiveStage('overview');
    } catch (error) {
      captureError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveDraft = async (): Promise<DiscoveryProjectDetail | null> => {
    if (!activeProject || !goalDraft || isSavingDraft) {
      return activeProject;
    }
    setIsSavingDraft(true);
    setErrorState(null);
    try {
      const updated = await discoveryClient.updateGoal(activeProject.id, {
        title: goalDraft.title,
        priority: goalDraft.priority,
        businessContext: goalDraft.businessContext,
        problemStatement: goalDraft.problemStatement,
        currentState: goalDraft.currentState,
        desiredFutureState: goalDraft.desiredFutureState,
        businessValue: goalDraft.businessValue,
        expectedOutcomes: goalDraft.expectedOutcomes,
        constraints: goalDraft.constraints,
      });
      syncProjectState(updated, { resetDirty: true });
      return updated;
    } catch (error) {
      captureError(error);
      return null;
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleDraftPatch = (patch: Partial<GoalDraftState>) => {
    setGoalDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setIsDirty(true);
  };

  const handleArchiveOrRestore = async () => {
    if (!activeProject || isMutating) return;
    setIsMutating(true);
    setErrorState(null);
    try {
      const isArchived =
        activeProject.status === 'archived' || activeProject.archivedAt !== null;
      const updated = isArchived
        ? await discoveryClient.updateProject(activeProject.id, { status: 'active' })
        : await discoveryClient.archiveProject(activeProject.id);
      syncProjectState(updated, { resetDirty: true });
    } catch (error) {
      captureError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmDelete = async (projectId: string) => {
    if (isMutating) return;
    setIsMutating(true);
    setErrorState(null);
    try {
      await discoveryClient.deleteProject(projectId);
      setConfirmDeleteProjectId(null);
      const list = await refreshProjectList();
      if (list.length > 0) {
        const detail = await discoveryClient.getProject(list[0]!.id);
        syncProjectState(detail, { resetDirty: true });
      } else {
        setActiveProject(null);
        setGoalDraft(null);
      }
    } catch (error) {
      captureError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const runMutation = async (fn: () => Promise<DiscoveryProjectDetail>) => {
    setIsMutating(true);
    setErrorState(null);
    try {
      if (isDirty) {
        const saved = await handleSaveDraft();
        if (!saved) {
          return;
        }
      }
      const updated = await fn();
      syncProjectState(updated, { resetDirty: true });
    } catch (error) {
      captureError(error);
    } finally {
      setIsMutating(false);
    }
  };

  const handleSendAssistMessage = async (content: string) => {
    if (!activeProject || isStreamingAssist) return;
    setErrorState(null);

    if (isDirty) {
      await handleSaveDraft();
    }

    const controller = new AbortController();
    assistAbortRef.current = controller;
    setIsStreamingAssist(true);

    try {
      await discoveryClient.assistStream(
        activeProject.id,
        { content },
        (event) => {
          setActiveProject((prev) => applyDiscoveryAssistSseEvent(prev, event));
        },
        controller.signal,
      );
      const refreshed = await discoveryClient.getProject(activeProject.id);
      syncProjectState(refreshed, { resetDirty: false });
    } catch (error) {
      if (!isAbortError(error)) {
        captureError(error);
      }
    } finally {
      if (assistAbortRef.current === controller) {
        assistAbortRef.current = null;
      }
      setIsStreamingAssist(false);
    }
  };

  const handleRetryAssist = async () => {
    if (!activeProject?.conversationId || isStreamingAssist) return;
    const controller = new AbortController();
    assistAbortRef.current = controller;
    setIsStreamingAssist(true);
    setErrorState(null);

    try {
      await chiefAiClient.streamRetry(
        activeProject.conversationId,
        (event) => {
          setActiveProject((prev) => applyDiscoveryAssistSseEvent(prev, event));
        },
        controller.signal,
      );
      const refreshed = await discoveryClient.getProject(activeProject.id);
      syncProjectState(refreshed, { resetDirty: false });
    } catch (error) {
      if (!isAbortError(error)) {
        captureError(error);
      }
    } finally {
      if (assistAbortRef.current === controller) {
        assistAbortRef.current = null;
      }
      setIsStreamingAssist(false);
    }
  };

  const handleExtractSuggestions = async () => {
    if (!activeProject || isExtracting) return;
    setIsExtracting(true);
    setErrorState(null);
    try {
      if (isDirty) {
        await handleSaveDraft();
      }
      const res = await discoveryClient.extractSuggestions(activeProject.id, {});
      syncProjectState(res.project, { resetDirty: false });
    } catch (error) {
      captureError(error);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleAcceptSuggestion = async (
    suggestionId: string,
    payload: AcceptDiscoverySuggestionRequest,
  ) => {
    if (!activeProject) return;
    setBusySuggestionId(suggestionId);
    setErrorState(null);
    try {
      const updated = await discoveryClient.acceptSuggestion(
        activeProject.id,
        suggestionId,
        payload,
      );
      syncProjectState(updated, { resetDirty: true });
    } catch (error) {
      captureError(error);
    } finally {
      setBusySuggestionId(null);
    }
  };

  const handleDismissSuggestion = async (suggestionId: string) => {
    if (!activeProject) return;
    setBusySuggestionId(suggestionId);
    setErrorState(null);
    try {
      const updated = await discoveryClient.dismissSuggestion(activeProject.id, suggestionId);
      syncProjectState(updated, { resetDirty: false });
    } catch (error) {
      captureError(error);
    } finally {
      setBusySuggestionId(null);
    }
  };

  const handleRunValidation = async (aiAssisted: boolean) => {
    if (!activeProject || isValidating) return;
    setIsValidating(true);
    setErrorState(null);
    try {
      if (isDirty) {
        const saved = await handleSaveDraft();
        if (!saved) return;
      }
      const updated = await discoveryClient.validateGoal(activeProject.id, { aiAssisted });
      syncProjectState(updated, { resetDirty: true });
    } catch (error) {
      captureError(error);
    } finally {
      setIsValidating(false);
    }
  };

  const handleApproveGoal = async (input: ApproveDiscoveryGoalRequest) => {
    if (!activeProject || isApproving) return;
    setIsApproving(true);
    setErrorState(null);
    try {
      if (isDirty) {
        const saved = await handleSaveDraft();
        if (!saved) return;
      }
      const updated = await discoveryClient.approveGoal(activeProject.id, input);
      syncProjectState(updated, { resetDirty: true });
    } catch (error) {
      captureError(error);
    } finally {
      setIsApproving(false);
    }
  };

  const handleLoadHandoff = async () => {
    if (!activeProject || isLoadingHandoff) return;
    setIsLoadingHandoff(true);
    setErrorState(null);
    try {
      const payload = await discoveryClient.getM4Handoff(activeProject.id);
      setHandoffPayload(payload);
    } catch (error) {
      captureError(error);
    } finally {
      setIsLoadingHandoff(false);
    }
  };

  const isDatabaseUnavailable = errorState?.code === 'database_unavailable';
  const visibleProjects = filterDiscoveryProjects(projects, {
    filter: projectFilter,
    search: projectSearch,
  });
  const isArchived = Boolean(
    activeProject && (activeProject.status === 'archived' || activeProject.archivedAt !== null),
  );
  const localizedError = errorState ? translateError(errorState.code, errorState.message) : null;

  if (isDatabaseUnavailable) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg border border-ois-border bg-ois-surface p-6">
        <Surface padding="lg" className="max-w-md text-center space-y-3">
          <h2 className="text-base font-semibold text-ois-text">
            {t('discovery.dbUnavailableTitle')}
          </h2>
          <p className="text-sm leading-relaxed text-ois-text-secondary">
            {t('discovery.dbUnavailableBody')}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => void initializeWorkspace()}
              className="inline-flex items-center gap-1.5 rounded-md bg-ois-accent px-4 py-2 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('discovery.retryConnection')}</span>
            </button>
          </div>
        </Surface>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-lg border border-ois-border bg-ois-surface">
      {/* Top Workspace Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-ois-border bg-ois-surface px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((open) => !open)}
            aria-expanded={isSidebarOpen}
            aria-label={t('discovery.projectsToggle')}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ois-border bg-ois-surface-subtle text-ois-text-secondary hover:bg-ois-surface-hover lg:hidden"
          >
            <PanelLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 dir="auto" className="truncate text-sm font-semibold text-ois-text">
                {activeProject ? activeProject.title : t('apps.discovery.title')}
              </h2>
              {activeProject && (
                <>
                  <span className="text-xs font-medium text-ois-text-muted tabular-nums">
                    {t('discovery.versionLabel', {
                      version: formatNumber(activeProject.businessGoal.version),
                    })}
                  </span>
                  <StatusIndicator
                    tone={getGoalStatusTone(activeProject.businessGoal.status)}
                    label={t(getGoalStatusTranslationKey(activeProject.businessGoal.status))}
                  />
                </>
              )}
            </div>
            {activeProject && (
              <p className="text-[11px] text-ois-text-muted tabular-nums">
                {t('discovery.progressSummary', {
                  completed: formatNumber(activeProject.progress.completedSections),
                  total: formatNumber(activeProject.progress.totalSections),
                })}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeProject && !isArchived && (
            <>
              <span className="text-[11px] text-ois-text-muted">
                {isSavingDraft
                  ? t('discovery.saving')
                  : isDirty
                    ? t('discovery.unsavedIndicator')
                    : t('discovery.savedIndicator')}
              </span>
              <button
                type="button"
                disabled={!isDirty || isSavingDraft}
                onClick={() => void handleSaveDraft()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-ois-accent px-3 py-1 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isSavingDraft ? t('discovery.saving') : t('discovery.saveDraft')}</span>
              </button>
            </>
          )}

          {activeProject && (
            <>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleArchiveOrRestore()}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1 text-xs font-medium text-ois-text-secondary hover:bg-ois-surface-hover"
              >
                {isArchived ? (
                  <>
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('discovery.restoreProject')}</span>
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('discovery.archiveProject')}</span>
                  </>
                )}
              </button>

              {confirmDeleteProjectId === activeProject.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => void handleConfirmDelete(activeProject.id)}
                    className="inline-flex min-h-[32px] items-center rounded-md bg-ois-status-critical px-2.5 py-1 text-xs font-medium text-white"
                  >
                    {t('discovery.confirmDeleteProject')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProjectId(null)}
                    className="inline-flex min-h-[32px] items-center rounded-md border border-ois-border bg-ois-surface px-2.5 py-1 text-xs text-ois-text-secondary"
                  >
                    {t('discovery.cancel')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => setConfirmDeleteProjectId(activeProject.id)}
                  aria-label={t('discovery.deleteProject')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-ois-border bg-ois-surface-subtle text-ois-text-muted hover:bg-ois-surface-hover hover:text-ois-status-critical"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => setIsAssistOpen((open) => !open)}
            aria-expanded={isAssistOpen}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1 text-xs font-medium text-ois-text-secondary hover:bg-ois-surface-hover"
          >
            <PanelRight className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
            <span>{t('discovery.assistToggle')}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Body */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Left Projects Rail */}
        <aside
          aria-label={t('discovery.projectsHeading')}
          className={`${
            isSidebarOpen
              ? 'flex absolute inset-y-0 start-0 z-20 w-72 shadow-md'
              : 'hidden'
          } lg:static lg:flex lg:w-64 xl:w-72 shrink-0 flex-col border-e border-ois-border bg-ois-surface-subtle`}
        >
          <div className="border-b border-ois-border-subtle p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ois-text-secondary">
                {t('discovery.projectsHeading')}
              </span>
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-ois-accent px-2.5 py-1 text-[11px] font-medium text-ois-accent-contrast hover:bg-ois-accent-hover"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>{t('discovery.newProject')}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-md border border-ois-border bg-ois-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setProjectFilter('active')}
                className={`rounded py-1 font-medium transition-colors ${
                  projectFilter === 'active'
                    ? 'bg-ois-accent text-ois-accent-contrast'
                    : 'text-ois-text-secondary hover:text-ois-text'
                }`}
              >
                {t('discovery.filterActive')}
              </button>
              <button
                type="button"
                onClick={() => setProjectFilter('archived')}
                className={`rounded py-1 font-medium transition-colors ${
                  projectFilter === 'archived'
                    ? 'bg-ois-accent text-ois-accent-contrast'
                    : 'text-ois-text-secondary hover:text-ois-text'
                }`}
              >
                {t('discovery.filterArchived')}
              </button>
            </div>

            <input
              type="search"
              dir="auto"
              value={projectSearch}
              onChange={(e) => setProjectSearch(e.target.value)}
              placeholder={t('discovery.searchProjects')}
              className="w-full rounded-md border border-ois-border bg-ois-surface px-2.5 py-1.5 text-xs text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
            />
          </div>

          {showCreateForm && (
            <form
              onSubmit={(e) => void handleCreateProject(e)}
              className="border-b border-ois-border bg-ois-surface p-3 space-y-2"
            >
              <div className="text-xs font-semibold text-ois-text">
                {t('discovery.createProjectHeading')}
              </div>
              <input
                type="text"
                dir="auto"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t('discovery.projectTitlePlaceholder')}
                className="w-full rounded border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <input
                type="text"
                dir="auto"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder={t('discovery.projectSummaryPlaceholder')}
                className="w-full rounded border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <textarea
                dir="auto"
                rows={2}
                value={newInitialIdea}
                onChange={(e) => setNewInitialIdea(e.target.value)}
                placeholder={t('discovery.initialIdeaPlaceholder')}
                className="w-full resize-none rounded border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs text-ois-text"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded border border-ois-border px-2.5 py-1 text-[11px] text-ois-text-secondary"
                >
                  {t('discovery.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isMutating || !newTitle.trim()}
                  className="rounded bg-ois-accent px-2.5 py-1 text-[11px] font-medium text-ois-accent-contrast disabled:opacity-50"
                >
                  {t('discovery.createProjectSubmit')}
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
            {isLoadingWorkspace ? (
              <div className="p-3 text-xs text-ois-text-muted">
                {t('discovery.loadingWorkspace')}
              </div>
            ) : visibleProjects.length === 0 ? (
              <div className="p-3 text-xs leading-relaxed text-ois-text-muted">
                {projectFilter === 'archived'
                  ? t('discovery.noArchivedProjects')
                  : t('discovery.noProjectsBody')}
              </div>
            ) : (
              visibleProjects.map((item) => {
                const isSelected = item.id === activeProject?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void loadProject(item.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`w-full rounded-md border p-2.5 text-start transition-colors ${
                      isSelected
                        ? 'border-ois-border bg-ois-surface'
                        : 'border-transparent hover:bg-ois-surface-hover'
                    }`}
                  >
                    <div
                      dir="auto"
                      className={`truncate text-xs font-medium ${
                        isSelected ? 'text-ois-accent' : 'text-ois-text'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ois-text-muted tabular-nums">
                      <span>{t(getGoalStatusTranslationKey(item.goalStatus))}</span>
                      <span>
                        {formatNumber(item.progress.percent)}%
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Center Structured Discovery Workspace */}
        <section className="flex flex-1 min-w-0 flex-col overflow-hidden bg-ois-bg">
          {localizedError && (
            <div
              role="alert"
              className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-md border border-ois-status-critical/40 bg-ois-surface px-3 py-2 text-xs text-ois-status-critical"
            >
              <span dir="auto">{localizedError}</span>
              <button
                type="button"
                onClick={() => setErrorState(null)}
                className="text-ois-text-muted hover:text-ois-text"
              >
                ×
              </button>
            </div>
          )}

          {isLoadingWorkspace || isLoadingProject ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-ois-text-muted">
              {isLoadingProject
                ? t('discovery.loadingProject')
                : t('discovery.loadingWorkspace')}
            </div>
          ) : !activeProject || !goalDraft ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <Surface padding="lg" className="max-w-lg text-center space-y-3">
                <h3 className="text-base font-semibold text-ois-text">
                  {t('discovery.noProjectsTitle')}
                </h3>
                <p className="text-sm leading-relaxed text-ois-text-secondary">
                  {t('discovery.noProjectsBody')}
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(true)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-ois-accent px-4 py-2 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('discovery.newProject')}</span>
                  </button>
                </div>
              </Surface>
            </div>
          ) : (
            <>
              {/* Stage Navigation Bar */}
              <nav
                aria-label={t('apps.discovery.title')}
                className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-ois-border bg-ois-surface px-4"
              >
                {DISCOVERY_STAGES.map((stageId) => {
                  const isCurrent = activeStage === stageId;
                  return (
                    <button
                      key={stageId}
                      type="button"
                      onClick={() => setActiveStage(stageId)}
                      aria-current={isCurrent ? 'page' : undefined}
                      className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                        isCurrent
                          ? 'border-ois-accent text-ois-accent'
                          : 'border-transparent text-ois-text-secondary hover:text-ois-text'
                      }`}
                    >
                      {t(STAGE_TRANSLATION_KEYS[stageId])}
                    </button>
                  );
                })}
              </nav>

              {/* Active Stage Content */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                {isArchived ? (
                  <div className="rounded-md border border-ois-border bg-ois-surface px-3 py-2 text-xs text-ois-text-secondary">
                    {t('discovery.archivedNotice')}
                  </div>
                ) : activeProject.businessGoal.status === 'validated' ? (
                  <div className="rounded-md border border-ois-border bg-ois-surface px-3 py-2 text-xs text-ois-text-secondary">
                    {t('discovery.validatedEditNotice', {
                      nextVersion: formatNumber(activeProject.businessGoal.version + 1),
                    })}
                  </div>
                ) : null}

                <DiscoverySections
                  project={activeProject}
                  stage={activeStage}
                  draft={goalDraft}
                  isArchived={isArchived}
                  isBusy={isMutating || isSavingDraft}
                  isValidating={isValidating}
                  isApproving={isApproving}
                  handoffPayload={handoffPayload}
                  isLoadingHandoff={isLoadingHandoff}
                  onChangeDraft={handleDraftPatch}
                  onAddStakeholder={(input) =>
                    runMutation(() => discoveryClient.addStakeholder(activeProject.id, input))
                  }
                  onToggleStakeholderCertainty={(stakeholderId, certainty) =>
                    runMutation(() =>
                      discoveryClient.updateStakeholder(activeProject.id, stakeholderId, {
                        certainty,
                      }),
                    )
                  }
                  onDeleteStakeholder={(stakeholderId) =>
                    runMutation(() =>
                      discoveryClient.deleteStakeholder(activeProject.id, stakeholderId),
                    )
                  }
                  onAddMetric={(input) =>
                    runMutation(() => discoveryClient.addSuccessMetric(activeProject.id, input))
                  }
                  onDeleteMetric={(metricId) =>
                    runMutation(() =>
                      discoveryClient.deleteSuccessMetric(activeProject.id, metricId),
                    )
                  }
                  onAddAssumption={(input) =>
                    runMutation(() => discoveryClient.addAssumption(activeProject.id, input))
                  }
                  onToggleAssumptionValidated={(assumptionId, validated) =>
                    runMutation(() =>
                      discoveryClient.updateAssumption(activeProject.id, assumptionId, {
                        validated,
                        certainty: validated ? 'confirmed_fact' : 'assumption',
                      }),
                    )
                  }
                  onDeleteAssumption={(assumptionId) =>
                    runMutation(() =>
                      discoveryClient.deleteAssumption(activeProject.id, assumptionId),
                    )
                  }
                  onAddRisk={(input) =>
                    runMutation(() => discoveryClient.addRisk(activeProject.id, input))
                  }
                  onDeleteRisk={(riskId) =>
                    runMutation(() => discoveryClient.deleteRisk(activeProject.id, riskId))
                  }
                  onRunValidation={handleRunValidation}
                  onApproveGoal={handleApproveGoal}
                  onLoadHandoff={handleLoadHandoff}
                  onHideHandoff={() => setHandoffPayload(null)}
                />
              </div>
            </>
          )}
        </section>

        {/* Right Chief AI Discovery Partner Rail */}
        {activeProject && isAssistOpen && (
          <aside
            aria-label={t('discovery.assistHeading')}
            className="flex absolute inset-y-0 end-0 z-20 w-full max-w-sm shadow-lg md:static md:max-w-none md:shadow-none md:w-80 xl:w-96 shrink-0 flex-col border-s border-ois-border"
          >
            <DiscoveryAssistPanel
              conversation={activeProject.conversation}
              pendingSuggestions={activeProject.pendingSuggestions}
              chiefAiStatus={chiefAiStatus}
              isArchived={isArchived}
              isStreaming={isStreamingAssist}
              isExtracting={isExtracting}
              busySuggestionId={busySuggestionId}
              onSendMessage={handleSendAssistMessage}
              onStopStreaming={() => assistAbortRef.current?.abort()}
              onRetryStreaming={handleRetryAssist}
              onExtractSuggestions={handleExtractSuggestions}
              onAcceptSuggestion={handleAcceptSuggestion}
              onDismissSuggestion={handleDismissSuggestion}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
