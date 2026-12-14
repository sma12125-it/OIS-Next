import { useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Check,
  Pencil,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  AcceptDiscoverySuggestionRequest,
  ChiefAiConversationDetail,
  ChiefAiStatusResponse,
  DiscoveryAiSuggestion,
  DiscoveryItemCertainty,
} from '@ois/contracts';
import { useTranslation } from '../../i18n/index.ts';

export interface DiscoveryAssistPanelProps {
  conversation: ChiefAiConversationDetail | null;
  pendingSuggestions: DiscoveryAiSuggestion[];
  chiefAiStatus: ChiefAiStatusResponse | null;
  isArchived: boolean;
  isStreaming: boolean;
  isExtracting: boolean;
  busySuggestionId: string | null;
  onSendMessage: (content: string) => Promise<void>;
  onStopStreaming: () => void;
  onRetryStreaming: () => Promise<void>;
  onExtractSuggestions: () => Promise<void>;
  onAcceptSuggestion: (
    suggestionId: string,
    payload: AcceptDiscoverySuggestionRequest,
  ) => Promise<void>;
  onDismissSuggestion: (suggestionId: string) => Promise<void>;
}

function getEditableSuggestionText(suggestion: DiscoveryAiSuggestion): string {
  const data = suggestion.proposedData;
  if (suggestion.targetType === 'goal_field') {
    return typeof data.value === 'string' ? data.value : suggestion.summary;
  }
  if (suggestion.targetType === 'outcome' || suggestion.targetType === 'risk') {
    return typeof data.title === 'string' ? data.title : suggestion.summary;
  }
  if (suggestion.targetType === 'constraint') {
    return typeof data.description === 'string' ? data.description : suggestion.summary;
  }
  if (suggestion.targetType === 'stakeholder' || suggestion.targetType === 'success_metric') {
    return typeof data.name === 'string' ? data.name : suggestion.summary;
  }
  if (suggestion.targetType === 'assumption') {
    return typeof data.statement === 'string' ? data.statement : suggestion.summary;
  }
  return suggestion.summary;
}

function buildEditedProposedData(
  suggestion: DiscoveryAiSuggestion,
  editedText: string,
): Record<string, unknown> {
  const next = { ...suggestion.proposedData };
  const trimmed = editedText.trim();
  if (!trimmed) {
    return next;
  }

  switch (suggestion.targetType) {
    case 'goal_field':
      next.value = trimmed;
      break;
    case 'outcome':
    case 'risk':
      next.title = trimmed;
      break;
    case 'constraint':
      next.description = trimmed;
      break;
    case 'stakeholder':
    case 'success_metric':
      next.name = trimmed;
      break;
    case 'assumption':
      next.statement = trimmed;
      break;
  }
  return next;
}

export function DiscoveryAssistPanel({
  conversation,
  pendingSuggestions,
  chiefAiStatus,
  isArchived,
  isStreaming,
  isExtracting,
  busySuggestionId,
  onSendMessage,
  onStopStreaming,
  onRetryStreaming,
  onExtractSuggestions,
  onAcceptSuggestion,
  onDismissSuggestion,
}: DiscoveryAssistPanelProps) {
  const { t, formatNumber, formatTime } = useTranslation();
  const [draft, setDraft] = useState('');
  const [editingSuggestionId, setEditingSuggestionId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState('');

  const messages = conversation?.messages ?? [];
  const lastMessage = messages[messages.length - 1];
  const canRetry = Boolean(
    !isStreaming &&
      !isArchived &&
      lastMessage &&
      lastMessage.role === 'assistant' &&
      (lastMessage.status === 'failed' || lastMessage.status === 'interrupted'),
  );

  const aiModeLabel =
    chiefAiStatus?.ai.mode === 'live'
      ? t('chiefAi.modeLive', {
          provider: chiefAiStatus.ai.provider,
          model: chiefAiStatus.ai.model,
        })
      : chiefAiStatus
        ? t('chiefAi.modeMock', { model: chiefAiStatus.ai.model })
        : t('chiefAi.checkingProvider');

  const quickPrompts = [
    {
      id: 'clarify',
      label: t('discovery.assistQuickClarify'),
      prompt: t('discovery.assistPromptClarify'),
    },
    {
      id: 'metrics',
      label: t('discovery.assistQuickMetrics'),
      prompt: t('discovery.assistPromptMetrics'),
    },
    {
      id: 'stakeholders',
      label: t('discovery.assistQuickStakeholders'),
      prompt: t('discovery.assistPromptStakeholders'),
    },
    {
      id: 'conflicts',
      label: t('discovery.assistQuickConflicts'),
      prompt: t('discovery.assistPromptConflicts'),
    },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || isStreaming || isArchived) {
      return;
    }
    setDraft('');
    await onSendMessage(content);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const content = draft.trim();
      if (!content || isStreaming || isArchived) {
        return;
      }
      setDraft('');
      void onSendMessage(content);
    }
  };

  const handleAccept = async (
    suggestion: DiscoveryAiSuggestion,
    certainty: Extract<DiscoveryItemCertainty, 'confirmed_fact' | 'assumption'>,
  ) => {
    const isEditing = editingSuggestionId === suggestion.id;
    const payload: AcceptDiscoverySuggestionRequest = {
      certainty,
      ...(isEditing
        ? { proposedData: buildEditedProposedData(suggestion, editDraftText) }
        : {}),
    };
    setEditingSuggestionId(null);
    setEditDraftText('');
    await onAcceptSuggestion(suggestion.id, payload);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-ois-surface-subtle">
      <div className="border-b border-ois-border px-4 py-3 bg-ois-surface">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ois-text">{t('discovery.assistHeading')}</h3>
            <p className="mt-0.5 truncate text-xs text-ois-text-muted">{aiModeLabel}</p>
          </div>
          <button
            type="button"
            onClick={() => void onExtractSuggestions()}
            disabled={isArchived || isExtracting || isStreaming}
            className="inline-flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-1 text-xs font-medium text-ois-text transition-colors hover:bg-ois-surface-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-ois-accent" aria-hidden="true" />
            <span>
              {isExtracting ? t('discovery.extracting') : t('discovery.extractSuggestions')}
            </span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {quickPrompts.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isArchived || isStreaming}
              onClick={() => void onSendMessage(item.prompt)}
              className="rounded-md border border-ois-border bg-ois-surface px-2 py-1 text-[11px] font-medium text-ois-text-secondary transition-colors hover:bg-ois-surface-hover hover:text-ois-text disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pending AI Suggestions Queue */}
      <div className="border-b border-ois-border bg-ois-surface/60 px-4 py-3 max-h-60 overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ois-text-secondary tabular-nums">
            {t('discovery.suggestionsHeading', {
              count: formatNumber(pendingSuggestions.length),
            })}
          </h4>
        </div>

        {pendingSuggestions.length === 0 ? (
          <p className="mt-1.5 text-xs leading-relaxed text-ois-text-muted">
            {t('discovery.suggestionsEmpty')}
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            {pendingSuggestions.map((suggestion) => {
              const isBusy = busySuggestionId === suggestion.id;
              const isEditing = editingSuggestionId === suggestion.id;

              return (
                <div
                  key={suggestion.id}
                  className="rounded-md border border-ois-border bg-ois-surface p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-ois-text-muted">
                    <span className="font-medium text-ois-accent">
                      {t('discovery.certainty.ai_suggestion')}
                    </span>
                    <button
                      type="button"
                      disabled={isArchived || isBusy}
                      onClick={() => {
                        if (isEditing) {
                          setEditingSuggestionId(null);
                          setEditDraftText('');
                        } else {
                          setEditingSuggestionId(suggestion.id);
                          setEditDraftText(getEditableSuggestionText(suggestion));
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-ois-text-secondary hover:text-ois-text disabled:opacity-50"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>{t('discovery.editSuggestionValue')}</span>
                    </button>
                  </div>

                  {isEditing ? (
                    <textarea
                      dir="auto"
                      rows={2}
                      value={editDraftText}
                      onChange={(e) => setEditDraftText(e.target.value)}
                      className="mt-1.5 w-full rounded border border-ois-border bg-ois-surface-subtle px-2 py-1.5 text-xs text-ois-text focus-visible:outline-2 focus-visible:outline-ois-focus-ring"
                    />
                  ) : (
                    <p dir="auto" className="mt-1 font-medium text-ois-text leading-snug">
                      {suggestion.summary}
                    </p>
                  )}

                  {suggestion.rationale && (
                    <p dir="auto" className="mt-1 text-[11px] text-ois-text-muted leading-snug">
                      {suggestion.rationale}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isArchived || isBusy}
                      onClick={() => void handleAccept(suggestion, 'confirmed_fact')}
                      className="inline-flex items-center gap-1 rounded bg-ois-accent px-2 py-1 text-[11px] font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>{t('discovery.acceptAsFact')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isArchived || isBusy}
                      onClick={() => void handleAccept(suggestion, 'assumption')}
                      className="inline-flex items-center gap-1 rounded border border-ois-border bg-ois-surface-subtle px-2 py-1 text-[11px] font-medium text-ois-text-secondary hover:bg-ois-surface-hover disabled:opacity-50"
                    >
                      <span>{t('discovery.acceptAsAssumption')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isArchived || isBusy}
                      onClick={() => void onDismissSuggestion(suggestion.id)}
                      className="inline-flex items-center gap-1 rounded border border-transparent px-2 py-1 text-[11px] text-ois-text-muted hover:text-ois-status-critical disabled:opacity-50"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>{t('discovery.dismissSuggestion')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual Conversation Stream */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-md border border-dashed border-ois-border bg-ois-surface p-3 text-xs leading-relaxed text-ois-text-muted">
            {t('discovery.assistSubtitle')}
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`rounded-lg border px-3 py-2.5 text-xs ${
                  isUser
                    ? 'border-ois-border bg-ois-surface ms-4'
                    : 'border-ois-border-subtle bg-ois-surface-hover/40 me-2'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-ois-text-muted tabular-nums">
                  <span className="font-semibold text-ois-text-secondary">
                    {isUser ? t('chiefAi.senderYou') : t('chiefAi.title')}
                  </span>
                  <span>{formatTime(msg.createdAt)}</span>
                </div>
                <div
                  dir="auto"
                  className="whitespace-pre-wrap break-words leading-relaxed text-ois-text"
                >
                  {msg.content || (msg.status === 'streaming' ? t('chiefAi.formulating') : '')}
                </div>
              </div>
            );
          })
        )}

        {canRetry && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void onRetryStreaming()}
              className="inline-flex items-center gap-1.5 rounded-md border border-ois-border bg-ois-surface px-2.5 py-1 text-xs font-medium text-ois-text-secondary hover:bg-ois-surface-hover"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{t('chiefAi.retryResponse')}</span>
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="border-t border-ois-border bg-ois-surface p-3"
      >
        <div className="flex items-end gap-2">
          <textarea
            dir="auto"
            rows={2}
            value={draft}
            disabled={isArchived}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('discovery.assistPlaceholder')}
            className="min-w-0 flex-1 resize-none rounded-md border border-ois-border bg-ois-surface-subtle px-2.5 py-2 text-xs text-ois-text placeholder:text-ois-text-muted focus-visible:outline-2 focus-visible:outline-ois-focus-ring disabled:opacity-50"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label={t('discovery.assistStop')}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-ois-border bg-ois-surface-subtle px-3 text-xs font-medium text-ois-text hover:bg-ois-surface-hover"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('discovery.assistStop')}</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isArchived || !draft.trim()}
              aria-label={t('discovery.assistSend')}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md bg-ois-accent px-3 text-xs font-medium text-ois-accent-contrast hover:bg-ois-accent-hover disabled:opacity-50"
            >
              <SendHorizontal className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
              <span>{t('discovery.assistSend')}</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
