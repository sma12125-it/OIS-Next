import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Check,
  PanelLeft,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  SendHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiMessage,
  ChiefAiSseEvent,
  ChiefAiStatusResponse,
} from '@ois/contracts';
import { StatusIndicator, Surface } from '@ois/ui';
import { useTranslation } from '../../i18n/index.ts';
import {
  ChiefAiClientError,
  defaultChiefAiClient,
  type ChiefAiClient,
} from '../../lib/chiefAiClient.ts';

export interface ChiefAiAppProps {
  client?: ChiefAiClient;
  initialStatus?: ChiefAiStatusResponse | null;
  initialConversations?: ChiefAiConversationSummary[];
  initialConversation?: ChiefAiConversationDetail | null;
  initialStreamingText?: string;
  initialError?: { code: string; message: string; retryable?: boolean } | null;
  skipInitialFetch?: boolean;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException
      ? error.name === 'AbortError'
      : error instanceof Error && error.name === 'AbortError'
  );
}

export function applyChiefAiSseEventToDetail(
  detail: ChiefAiConversationDetail | null,
  event: ChiefAiSseEvent,
): ChiefAiConversationDetail | null {
  if (event.type === 'session') {
    const existingMessages = detail?.id === event.conversationId ? detail.messages : [];
    const byId = new Map<string, ChiefAiMessage>();
    for (const msg of existingMessages) {
      byId.set(msg.id, msg);
    }
    byId.set(event.userMessage.id, event.userMessage);
    byId.set(event.assistantMessage.id, event.assistantMessage);

    const ordered = [...byId.values()].sort((a, b) => a.sequence - b.sequence);
    return {
      id: event.conversationId,
      title: event.conversationTitle,
      createdAt: detail?.createdAt ?? event.userMessage.createdAt,
      updatedAt: event.assistantMessage.updatedAt,
      messages: ordered,
    };
  }

  if (!detail || detail.id !== event.conversationId) {
    return detail;
  }

  if (event.type === 'delta') {
    return {
      ...detail,
      messages: detail.messages.map((msg) =>
        msg.id === event.messageId
          ? {
              ...msg,
              status: 'streaming',
              content: msg.content + event.text,
            }
          : msg,
      ),
    };
  }

  if (event.type === 'completed' || event.type === 'interrupted') {
    const updated = detail.messages.map((msg) =>
      msg.id === event.message.id ? event.message : msg,
    );
    return {
      ...detail,
      updatedAt: event.message.updatedAt,
      messages: updated,
    };
  }

  if (event.type === 'error' && event.message) {
    const updatedMsg = event.message;
    return {
      ...detail,
      updatedAt: updatedMsg.updatedAt,
      messages: detail.messages.map((msg) => (msg.id === updatedMsg.id ? updatedMsg : msg)),
    };
  }

  return detail;
}

export function ChiefAiApp({
  client = defaultChiefAiClient,
  initialStatus = null,
  initialConversations = [],
  initialConversation = null,
  initialStreamingText = '',
  initialError = null,
  skipInitialFetch = false,
}: ChiefAiAppProps) {
  const { t, formatNumber, formatTime, translateError } = useTranslation();

  const [status, setStatus] = useState<ChiefAiStatusResponse | null>(initialStatus);
  const [conversations, setConversations] =
    useState<ChiefAiConversationSummary[]>(initialConversations);
  const [activeConversation, setActiveConversation] =
    useState<ChiefAiConversationDetail | null>(initialConversation);

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState<boolean>(!skipInitialFetch);
  const [isLoadingConversation, setIsLoadingConversation] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>('');
  const [errorState, setErrorState] = useState<{
    code: string;
    message: string;
    retryable?: boolean;
  } | null>(initialError);

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const starterPrompts = [
    { title: t('chiefAi.starter1Title'), prompt: t('chiefAi.starter1Prompt') },
    { title: t('chiefAi.starter2Title'), prompt: t('chiefAi.starter2Prompt') },
    { title: t('chiefAi.starter3Title'), prompt: t('chiefAi.starter3Prompt') },
  ];

  const activeConversationId = activeConversation?.id ?? null;
  const isPersistenceConnected = status?.persistence.status === 'connected';
  const isAiConfigured = status?.ai.configured ?? true;
  const canSubmitTurn =
    !isStreaming &&
    isPersistenceConnected &&
    isAiConfigured &&
    draft.trim().length > 0;

  const refreshConversations = useCallback(async () => {
    const list = await client.listConversations();
    setConversations(list);
    return list;
  }, [client]);

  const loadConversationDetail = useCallback(
    async (conversationId: string) => {
      setIsLoadingConversation(true);
      setErrorState(null);
      try {
        const detail = await client.getConversation(conversationId);
        setActiveConversation(detail);
        setIsSidebarOpen(false);
      } catch (error) {
        if (error instanceof ChiefAiClientError) {
          setErrorState({
            code: error.code,
            message: error.message,
            retryable: error.retryable,
          });
        } else {
          setErrorState({
            code: 'load_failed',
            message: t('chiefAi.loadFailed'),
            retryable: true,
          });
        }
      } finally {
        setIsLoadingConversation(false);
      }
    },
    [client, t],
  );

  const initializeWorkspace = useCallback(async () => {
    setIsLoadingWorkspace(true);
    setErrorState(null);
    try {
      const nextStatus = await client.fetchStatus();
      setStatus(nextStatus);

      if (nextStatus.persistence.status === 'connected') {
        const list = await client.listConversations();
        setConversations(list);

        if (list.length > 0 && !activeConversationId) {
          const detail = await client.getConversation(list[0]!.id);
          setActiveConversation(detail);
        }
      } else {
        setConversations([]);
      }
    } catch (error) {
      if (error instanceof ChiefAiClientError) {
        setErrorState({
          code: error.code,
          message: error.message,
          retryable: error.retryable,
        });
      } else {
        setErrorState({
          code: 'connection_error',
          message: t('chiefAi.connectionError'),
          retryable: true,
        });
      }
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, [activeConversationId, client, t]);

  useEffect(() => {
    if (!skipInitialFetch) {
      void initializeWorkspace();
    }
  }, [skipInitialFetch, initializeWorkspace]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [activeConversation?.messages.length, isStreaming]);

  const handleCreateConversation = async () => {
    if (!isPersistenceConnected || isStreaming) {
      return;
    }

    setErrorState(null);
    setConfirmDeleteId(null);
    setRenamingId(null);
    try {
      const created = await client.createConversation();
      setActiveConversation(created);
      setIsSidebarOpen(false);
      await refreshConversations();
    } catch (error) {
      setErrorState(
        error instanceof ChiefAiClientError
          ? { code: error.code, message: error.message, retryable: error.retryable }
          : { code: 'create_failed', message: t('chiefAi.createFailed'), retryable: true },
      );
    }
  };

  const handleRenameSubmit = async (conversationId: string, event: FormEvent) => {
    event.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      return;
    }

    setErrorState(null);
    try {
      const updatedSummary = await client.renameConversation(conversationId, trimmed);
      setConversations((prev) =>
        prev.map((item) => (item.id === conversationId ? updatedSummary : item)),
      );
      setActiveConversation((prev) =>
        prev && prev.id === conversationId ? { ...prev, title: updatedSummary.title } : prev,
      );
      setRenamingId(null);
      setRenameDraft('');
    } catch (error) {
      setErrorState(
        error instanceof ChiefAiClientError
          ? { code: error.code, message: error.message, retryable: error.retryable }
          : { code: 'rename_failed', message: t('chiefAi.renameFailed'), retryable: true },
      );
    }
  };

  const handleDeleteConfirm = async (conversationId: string) => {
    if (isStreaming && activeConversationId === conversationId) {
      return;
    }

    setErrorState(null);
    try {
      await client.deleteConversation(conversationId);
      setConfirmDeleteId(null);
      const remaining = conversations.filter((item) => item.id !== conversationId);
      setConversations(remaining);

      if (activeConversationId === conversationId) {
        if (remaining.length > 0) {
          await loadConversationDetail(remaining[0]!.id);
        } else {
          setActiveConversation(null);
        }
      }
    } catch (error) {
      setErrorState(
        error instanceof ChiefAiClientError
          ? { code: error.code, message: error.message, retryable: error.retryable }
          : { code: 'delete_failed', message: t('chiefAi.deleteFailed'), retryable: true },
      );
    }
  };

  const runStream = async (
    executor: (onEvent: (event: ChiefAiSseEvent) => void, signal: AbortSignal) => Promise<void>,
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);
    setErrorState(null);

    try {
      await executor((event) => {
        setActiveConversation((prev) => applyChiefAiSseEventToDetail(prev, event));
        if (event.type === 'error') {
          setErrorState(event.error);
        }
      }, controller.signal);

      await refreshConversations().catch(() => {});
    } catch (error) {
      if (isAbortError(error)) {
        if (activeConversationId) {
          await client
            .getConversation(activeConversationId)
            .then((fresh) => setActiveConversation(fresh))
            .catch(() => {});
        }
        await refreshConversations().catch(() => {});
      } else if (error instanceof ChiefAiClientError) {
        setErrorState({
          code: error.code,
          message: error.message,
          retryable: error.retryable,
        });
      } else {
        setErrorState({
          code: 'stream_failed',
          message: t('chiefAi.streamFailed'),
          retryable: true,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const handleSendMessage = async () => {
    const content = draft.trim();
    if (!content || isStreaming || !isPersistenceConnected || !isAiConfigured) {
      return;
    }

    setErrorState(null);
    let targetConversation = activeConversation;

    try {
      if (!targetConversation) {
        targetConversation = await client.createConversation();
        setActiveConversation(targetConversation);
      }
    } catch (error) {
      setErrorState(
        error instanceof ChiefAiClientError
          ? { code: error.code, message: error.message, retryable: error.retryable }
          : { code: 'create_failed', message: t('chiefAi.createFailed'), retryable: true },
      );
      return;
    }

    setDraft('');
    const targetId = targetConversation.id;

    await runStream((onEvent, signal) =>
      client.streamMessage(targetId, content, onEvent, signal),
    );
  };

  const handleRetryLatest = async () => {
    if (!activeConversationId || isStreaming) {
      return;
    }

    await runStream((onEvent, signal) =>
      client.streamRetry(activeConversationId, onEvent, signal),
    );
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void handleSendMessage();
    }
  };

  const messages = activeConversation?.messages ?? [];
  const lastMessage = messages[messages.length - 1];
  const canRetryLatest = Boolean(
    !isStreaming &&
      lastMessage &&
      lastMessage.role === 'assistant' &&
      (lastMessage.status === 'failed' || lastMessage.status === 'interrupted'),
  );

  const aiModeLabel =
    status?.ai.mode === 'live'
      ? t('chiefAi.modeLive', { provider: status.ai.provider, model: status.ai.model })
      : status
        ? t('chiefAi.modeMock', { model: status.ai.model })
        : t('chiefAi.checkingProvider');

  const localizedErrorMessage = errorState
    ? translateError(errorState.code, errorState.message)
    : null;

  return (
    <div className="flex h-full min-h-[380px] flex-col overflow-hidden rounded-lg border border-ois-border bg-ois-surface">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-ois-border bg-ois-surface px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((open) => !open)}
            aria-expanded={isSidebarOpen}
            aria-label={t('chiefAi.toggleHistory')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ois-border bg-ois-surface-subtle text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text lg:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            <PanelLeft className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <h2
              dir="auto"
              className="truncate text-base font-semibold tracking-tight text-ois-text"
            >
              {activeConversation ? activeConversation.title : t('chiefAi.title')}
            </h2>
            <p className="truncate text-xs text-ois-text-muted tabular-nums">{aiModeLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status && status.persistence.status !== 'connected' && (
            <StatusIndicator tone="attention" label={t('chiefAi.persistenceOffline')} />
          )}

          <button
            type="button"
            onClick={() => void initializeWorkspace()}
            disabled={isLoadingWorkspace || isStreaming}
            aria-label={t('common.refresh')}
            title={t('common.refresh')}
            className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-ois-border bg-ois-surface-subtle px-2.5 py-1.5 text-xs font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${isLoadingWorkspace ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => void handleCreateConversation()}
            disabled={!isPersistenceConnected || isStreaming}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-ois-accent px-3.5 py-1.5 text-xs font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('chiefAi.newSession')}</span>
          </button>
        </div>
      </header>

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <aside
          aria-label={t('chiefAi.historyAriaLabel')}
          className={`${
            isSidebarOpen
              ? 'flex absolute inset-y-0 start-0 z-20 w-72 shadow-md'
              : 'hidden'
          } lg:static lg:flex lg:w-68 xl:w-72 shrink-0 flex-col border-e border-ois-border bg-ois-surface-subtle`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-ois-border-subtle px-4 py-2.5">
            <span className="text-xs font-semibold text-ois-text-secondary">
              {t('chiefAi.sessionsTitle', { count: formatNumber(conversations.length) })}
            </span>
            <button
              type="button"
              onClick={() => void initializeWorkspace()}
              disabled={isLoadingWorkspace}
              aria-label={t('chiefAi.refreshSessions')}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ois-text-muted transition-colors hover:bg-ois-surface-hover hover:text-ois-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingWorkspace ? 'motion-safe:animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
            {isLoadingWorkspace && conversations.length === 0 ? (
              <div className="p-3 text-xs text-ois-text-muted">{t('chiefAi.loadingSessions')}</div>
            ) : conversations.length === 0 ? (
              <div className="p-3 text-xs leading-relaxed text-ois-text-muted">
                {isPersistenceConnected
                  ? t('chiefAi.noSessionsConnected')
                  : t('chiefAi.noSessionsUnconfigured')}
              </div>
            ) : (
              conversations.map((item) => {
                const isSelected = item.id === activeConversationId;
                const isRenaming = renamingId === item.id;
                const isConfirmingDelete = confirmDeleteId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`rounded-md border transition-colors ${
                      isSelected
                        ? 'border-ois-border bg-ois-surface'
                        : 'border-transparent hover:bg-ois-surface-hover'
                    }`}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => void handleRenameSubmit(item.id, e)}
                        className="flex items-center gap-1 p-2"
                      >
                        <input
                          type="text"
                          dir="auto"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label={t('chiefAi.renameInputAria')}
                          maxLength={120}
                          autoFocus
                          className="min-w-0 flex-1 rounded border border-ois-border bg-ois-surface px-2 py-1 text-xs text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                        />
                        <button
                          type="submit"
                          aria-label={t('chiefAi.saveTitleAria')}
                          className="inline-flex h-7 w-7 items-center justify-center rounded bg-ois-accent text-ois-accent-contrast"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(null);
                            setRenameDraft('');
                          }}
                          aria-label={t('chiefAi.cancelRenameAria')}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-ois-border text-ois-text-secondary"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    ) : isConfirmingDelete ? (
                      <div className="space-y-2 p-2.5">
                        <p className="text-xs text-ois-text">{t('chiefAi.deletePrompt')}</p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDeleteConfirm(item.id)}
                            className="inline-flex min-h-[28px] items-center rounded bg-ois-status-critical px-2.5 py-1 text-xs font-medium text-white"
                          >
                            {t('common.delete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[28px] items-center rounded border border-ois-border bg-ois-surface px-2.5 py-1 text-xs text-ois-text-secondary"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-1 p-2">
                        <button
                          type="button"
                          onClick={() => void loadConversationDetail(item.id)}
                          aria-current={isSelected ? 'true' : undefined}
                          className="min-w-0 flex-1 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring rounded"
                        >
                          <div
                            dir="auto"
                            className={`truncate text-xs font-medium ${
                              isSelected ? 'text-ois-accent' : 'text-ois-text'
                            }`}
                          >
                            {item.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ois-text-muted tabular-nums">
                            <span>
                              {t('chiefAi.messageCount', {
                                count: formatNumber(item.messageCount),
                              })}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTime(item.updatedAt)}</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setRenamingId(item.id);
                              setRenameDraft(item.title);
                            }}
                            aria-label={`${t('chiefAi.renameTitle')} ${item.title}`}
                            title={t('chiefAi.renameTitle')}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-ois-text-muted transition-colors hover:bg-ois-surface-subtle hover:text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(null);
                              setConfirmDeleteId(item.id);
                            }}
                            disabled={isStreaming && isSelected}
                            aria-label={`${t('chiefAi.deleteTitle')} ${item.title}`}
                            title={t('chiefAi.deleteTitle')}
                            className="inline-flex h-7 w-7 items-center justify-center rounded text-ois-text-muted transition-colors hover:bg-ois-surface-subtle hover:text-ois-status-critical disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        <section
          aria-label={t('chiefAi.conversationAriaLabel')}
          className="flex flex-1 min-w-0 min-h-0 flex-col bg-ois-surface"
        >
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
            {status && status.persistence.status !== 'connected' && (
              <Surface className="p-4 border-ois-border bg-ois-surface-subtle">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <StatusIndicator
                      tone="attention"
                      label={t('chiefAi.persistenceBannerTitle')}
                    />
                    <p className="text-xs leading-relaxed text-ois-text-secondary">
                      {t('chiefAi.persistenceBannerBody')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void initializeWorkspace()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface px-3 py-1.5 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('chiefAi.retryCheck')}</span>
                  </button>
                </div>
              </Surface>
            )}

            {status && !status.ai.configured && (
              <Surface className="p-4 border-ois-status-critical-border">
                <StatusIndicator tone="critical" label={t('chiefAi.aiMisconfigured')} />
                <p className="mt-1.5 text-xs text-ois-text-secondary">
                  {t('chiefAi.aiMisconfiguredHint')}
                </p>
              </Surface>
            )}

            {errorState && localizedErrorMessage && (
              <Surface className="p-4 border-ois-status-critical-border">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <StatusIndicator tone="critical" label={t('chiefAi.requestFailed')} />
                  <div className="flex items-center gap-2 shrink-0">
                    {errorState.retryable && canRetryLatest && (
                      <button
                        type="button"
                        onClick={() => void handleRetryLatest()}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-ois-accent px-3 py-1 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover"
                      >
                        <RotateCcw className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
                        <span>{t('common.retry')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setErrorState(null)}
                      className="inline-flex min-h-[32px] items-center rounded-md border border-ois-border px-2.5 py-1 text-xs text-ois-text-secondary hover:bg-ois-surface-hover"
                    >
                      {t('common.dismiss')}
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-ois-text-secondary">{localizedErrorMessage}</p>
              </Surface>
            )}

            {isLoadingConversation ? (
              <div className="py-10 text-center text-sm text-ois-text-muted">
                {t('chiefAi.loadingConversation')}
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-6 sm:py-10 space-y-6">
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-ois-text text-balance">
                    {t('chiefAi.emptyHeading')}
                  </h3>
                  <p className="text-sm leading-relaxed text-ois-text-secondary">
                    {t('chiefAi.emptyBody')}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {starterPrompts.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      onClick={() => setDraft(starter.prompt)}
                      className="flex flex-col justify-between rounded-lg border border-ois-border bg-ois-surface p-3.5 text-start transition-colors hover:bg-ois-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
                    >
                      <span className="text-xs font-semibold text-ois-text">{starter.title}</span>
                      <span className="mt-1.5 text-xs leading-relaxed text-ois-text-muted line-clamp-3">
                        {starter.prompt}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((message, index) => {
                  const isUser = message.role === 'user';
                  const isLast = index === messages.length - 1;
                  const displayContent =
                    message.status === 'streaming' && !message.content && initialStreamingText
                      ? initialStreamingText
                      : message.content;

                  const messageErrorText =
                    message.errorCode || message.errorMessage
                      ? translateError(message.errorCode, message.errorMessage)
                      : null;

                  return (
                    <article
                      key={message.id}
                      aria-label={
                        isUser ? t('chiefAi.userMessageAria') : t('chiefAi.assistantMessageAria')
                      }
                      className={`rounded-lg border p-4 ${
                        isUser
                          ? 'border-ois-border bg-ois-surface-subtle'
                          : 'border-ois-border bg-ois-surface'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-ois-border-subtle">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-ois-text">
                            {isUser ? t('chiefAi.senderYou') : t('chiefAi.senderChiefAi')}
                          </span>
                          {!isUser && message.provider && (
                            <>
                              <span aria-hidden="true" className="text-ois-text-muted">
                                ·
                              </span>
                              <span dir="ltr" className="text-ois-text-muted">
                                {message.provider === 'mock'
                                  ? t('chiefAi.providerMockTag')
                                  : message.provider}
                                {message.model ? ` / ${message.model}` : ''}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true" className="text-ois-text-muted">
                            ·
                          </span>
                          <span className="text-ois-text-muted tabular-nums">
                            {formatTime(message.createdAt)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {message.status === 'streaming' && (
                            <StatusIndicator tone="info" label={t('chiefAi.statusStreaming')} />
                          )}
                          {message.status === 'interrupted' && (
                            <StatusIndicator
                              tone="attention"
                              label={t('chiefAi.statusInterrupted')}
                            />
                          )}
                          {message.status === 'failed' && (
                            <StatusIndicator tone="critical" label={t('chiefAi.statusFailed')} />
                          )}
                        </div>
                      </div>

                      <div
                        dir="auto"
                        className="mt-3 text-sm leading-relaxed text-ois-text whitespace-pre-wrap break-words"
                      >
                        {displayContent ||
                          (message.status === 'streaming'
                            ? t('chiefAi.formulating')
                            : messageErrorText || t('chiefAi.noResponseContent'))}
                      </div>

                      {(message.status === 'failed' || message.status === 'interrupted') &&
                        messageErrorText &&
                        displayContent && (
                          <p className="mt-2 text-xs text-ois-text-muted">{messageErrorText}</p>
                        )}

                      {isLast &&
                        !isUser &&
                        (message.status === 'failed' || message.status === 'interrupted') &&
                        !isStreaming && (
                          <div className="mt-3 pt-3 border-t border-ois-border-subtle flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => void handleRetryLatest()}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface-subtle px-3 py-1 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                            >
                              <RotateCcw
                                className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100"
                                aria-hidden="true"
                              />
                              <span>{t('chiefAi.retryResponse')}</span>
                            </button>
                          </div>
                        )}
                    </article>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-ois-border bg-ois-surface px-4 py-3 sm:px-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
              className="mx-auto max-w-3xl space-y-2"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <label htmlFor="chief-ai-composer" className="sr-only">
                  {t('chiefAi.composerLabel')}
                </label>
                <textarea
                  id="chief-ai-composer"
                  dir="auto"
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  disabled={!isPersistenceConnected || !isAiConfigured || isStreaming}
                  placeholder={
                    !isPersistenceConnected
                      ? t('chiefAi.composerPlaceholderUnconfigured')
                      : !isAiConfigured
                        ? t('chiefAi.composerPlaceholderMisconfigured')
                        : t('chiefAi.composerPlaceholderConnected')
                  }
                  className="min-h-[60px] max-h-40 flex-1 resize-y rounded-lg border border-ois-border bg-ois-surface-subtle px-3.5 py-2.5 text-sm text-ois-text placeholder:text-ois-text-muted disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStopStreaming}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-ois-border bg-ois-surface-subtle px-4 py-2 text-sm font-medium text-ois-text transition-colors hover:bg-ois-surface-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
                  >
                    <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('chiefAi.stop')}</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!canSubmitTurn}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-ois-accent px-4 py-2 text-sm font-medium text-ois-accent-contrast transition-colors hover:bg-ois-accent-hover disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ois-focus-ring"
                  >
                    <SendHorizontal
                      className="h-4 w-4 shrink-0 rtl:-scale-x-100"
                      aria-hidden="true"
                    />
                    <span>{t('chiefAi.send')}</span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
