import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as { React?: typeof React }).React = React;
import type {
  ChiefAiStatusResponse,
  DiscoveryProjectDetail,
  DiscoveryProjectSummary,
} from '@ois/contracts';
import { getDesktopAppMeta } from '../../desktop/appMetadata.ts';
import { getDesktopApp } from '../../desktop/registry.ts';
import { createDesktopStore, selectWindowByAppId } from '../../desktop/store.ts';
import { LocaleOverrideProvider } from '../../i18n/index.ts';
import { DiscoveryApp } from './DiscoveryApp.tsx';
import {
  applyDiscoveryAssistSseEvent,
  filterDiscoveryProjects,
} from './DiscoveryWorkspaceUtils.ts';

const MOCK_STATUS: ChiefAiStatusResponse = {
  ai: {
    mode: 'mock',
    provider: 'mock',
    model: 'mock-ois-v1',
    streaming: true,
    configured: true,
    message: 'Mock active',
  },
  persistence: {
    status: 'connected',
    persistent: true,
    provider: 'postgresql',
    message: 'Connected',
  },
};

function createSampleProjectDetail(): DiscoveryProjectDetail {
  const now = '2026-12-13T08:00:00.000Z';
  return {
    id: 'proj-1',
    title: 'Support Triage Modernization',
    summary: 'Automate first-line routing',
    status: 'in_review',
    conversationId: 'conv-1',
    conversation: {
      id: 'conv-1',
      title: 'Discovery · Support Triage Modernization',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'm1',
          conversationId: 'conv-1',
          sequence: 1,
          role: 'user',
          content: 'What KPIs should we track?',
          status: 'completed',
          provider: null,
          model: null,
          errorCode: null,
          errorMessage: null,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'm2',
          conversationId: 'conv-1',
          sequence: 2,
          role: 'assistant',
          content: 'Track Median First Response Time and SLA Compliance.',
          status: 'completed',
          provider: 'mock',
          model: 'mock-ois-v1',
          errorCode: null,
          errorMessage: null,
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
    businessGoal: {
      id: 'goal-1',
      projectId: 'proj-1',
      version: 1,
      status: 'in_review',
      priority: 'high',
      title: 'Automated Support Triage',
      businessContext: 'Support desk handles 1200 tickets/week.',
      problemStatement: 'Manual routing delays SLA responses.',
      currentState: 'Spreadsheets and manual tagging.',
      desiredFutureState: 'Automated classification and queue routing.',
      businessValue: 'Saves 120 agent hours monthly.',
      expectedOutcomes: [
        {
          id: 'out-1',
          title: '90% routing accuracy',
          description: 'Route standard tickets automatically.',
          origin: 'user',
          certainty: 'confirmed_fact',
        },
      ],
      constraints: [
        {
          id: 'con-1',
          category: 'budget',
          description: 'Max $45k Phase 1',
          origin: 'user',
          certainty: 'confirmed_fact',
        },
      ],
      stakeholders: [
        {
          id: 'stk-1',
          goalId: 'goal-1',
          name: 'Support Lead',
          role: 'Operational Owner',
          influenceLevel: 'high',
          interestLevel: 'high',
          needs: 'Queue visibility',
          concerns: 'VIP escalation accuracy',
          origin: 'user',
          certainty: 'confirmed_fact',
          createdAt: now,
          updatedAt: now,
        },
      ],
      successMetrics: [
        {
          id: 'met-1',
          goalId: 'goal-1',
          name: 'Median First Response Time',
          baseline: '270',
          target: '45',
          unit: 'minutes',
          timeframe: '90 days',
          measurementMethod: 'Helpdesk report',
          origin: 'user',
          certainty: 'confirmed_fact',
          createdAt: now,
          updatedAt: now,
        },
      ],
      assumptions: [
        {
          id: 'asm-1',
          goalId: 'goal-1',
          statement: 'Current taxonomy covers 85% of tickets',
          category: 'data',
          impactIfWrong: 'Workshop needed',
          validated: false,
          origin: 'ai_accepted',
          certainty: 'assumption',
          createdAt: now,
          updatedAt: now,
        },
      ],
      risks: [
        {
          id: 'rsk-1',
          goalId: 'goal-1',
          kind: 'risk',
          title: 'CRM API rate limiting',
          description: 'Burst traffic throttling',
          severity: 'medium',
          likelihood: 'medium',
          mitigation: 'Queue retries',
          dependencyOwner: 'CRM Platform Team',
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
    },
    progress: {
      completedSections: 7,
      totalSections: 7,
      percent: 100,
      sections: [
        { section: 'context', completed: true },
        { section: 'problem', completed: true },
        { section: 'stakeholders', completed: true },
        { section: 'outcomes', completed: true },
        { section: 'constraints', completed: true },
        { section: 'metrics', completed: true },
        { section: 'risks', completed: true },
      ],
    },
    latestValidation: {
      id: 'val-1',
      projectId: 'proj-1',
      goalId: 'goal-1',
      goalVersion: 1,
      status: 'ready_for_approval',
      aiAssisted: true,
      provider: 'mock',
      model: 'mock-ois-v1',
      checks: [
        {
          dimension: 'problemClarity',
          passed: true,
          severity: 'recommendation',
          summary: 'Clear problem and baseline.',
        },
      ],
      missingInformation: [],
      conflictingInformation: [],
      improvementSuggestions: [],
      unresolvedQuestions: ['Confirm fallback SLA threshold for peak holidays.'],
      createdAt: now,
    },
    pendingSuggestions: [
      {
        id: 'sug-1',
        projectId: 'proj-1',
        targetType: 'success_metric',
        fieldKey: null,
        summary: 'Add SLA Compliance Rate target 98%',
        rationale: 'Ensures routing accuracy translates to SLA compliance.',
        proposedData: { name: 'SLA Compliance Rate', target: '98%' },
        certainty: 'ai_suggestion',
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      },
    ],
    versions: [],
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };
}

describe('M3 Discovery Desktop Application & Bilingual UI', () => {
  it('1. registers Discovery in Desktop metadata, registry, and window manager', () => {
    const meta = getDesktopAppMeta('discovery');
    assert.equal(meta.id, 'discovery');
    assert.equal(meta.category, 'Strategy');

    const appDef = getDesktopApp('discovery');
    assert.equal(appDef.id, 'discovery');

    const store = createDesktopStore('light');
    store.getState().openApp('discovery');
    const win = selectWindowByAppId(store.getState(), 'discovery');
    assert.ok(win);
    assert.equal(store.getState().activeWindowId, win.windowId);
  });

  it('2. filters Discovery projects accurately by active/archived state and search query', () => {
    const baseProgress = createSampleProjectDetail().progress;
    const now = '2026-12-13T08:00:00.000Z';
    const items: DiscoveryProjectSummary[] = [
      {
        id: 'p1',
        title: 'Support Triage',
        summary: 'Helpdesk routing',
        status: 'active',
        conversationId: 'c1',
        goalTitle: 'SLA Goal',
        goalStatus: 'draft',
        goalVersion: 1,
        priority: 'high',
        progress: baseProgress,
        validationStatus: null,
        pendingSuggestionCount: 0,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
      },
      {
        id: 'p2',
        title: 'Legacy Payroll Migration',
        summary: 'HR archive',
        status: 'archived',
        conversationId: 'c2',
        goalTitle: 'Payroll Goal',
        goalStatus: 'validated',
        goalVersion: 1,
        priority: 'medium',
        progress: baseProgress,
        validationStatus: 'validated',
        pendingSuggestionCount: 0,
        createdAt: now,
        updatedAt: now,
        archivedAt: now,
      },
    ];

    assert.equal(filterDiscoveryProjects(items, { filter: 'active', search: '' }).length, 1);
    assert.equal(filterDiscoveryProjects(items, { filter: 'archived', search: '' }).length, 1);
    assert.equal(filterDiscoveryProjects(items, { filter: 'active', search: 'triage' }).length, 1);
    assert.equal(filterDiscoveryProjects(items, { filter: 'active', search: 'payroll' }).length, 0);
  });

  it('3. applies Discovery Chief AI SSE delta events cleanly', () => {
    const project = createSampleProjectDetail();
    const updated = applyDiscoveryAssistSseEvent(project, {
      type: 'session',
      conversationId: 'conv-1',
      conversationTitle: 'Discovery · Support Triage',
      aiMode: 'mock',
      provider: 'mock',
      model: 'mock-ois-v1',
      userMessage: {
        id: 'm3',
        conversationId: 'conv-1',
        sequence: 3,
        role: 'user',
        content: 'Check risks',
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: project.createdAt,
        updatedAt: project.createdAt,
      },
      assistantMessage: {
        id: 'm4',
        conversationId: 'conv-1',
        sequence: 4,
        role: 'assistant',
        content: '',
        status: 'streaming',
        provider: 'mock',
        model: 'mock-ois-v1',
        errorCode: null,
        errorMessage: null,
        createdAt: project.createdAt,
        updatedAt: project.createdAt,
      },
    });
    const withDelta = applyDiscoveryAssistSseEvent(updated, {
      type: 'delta',
      conversationId: 'conv-1',
      messageId: 'm4',
      text: 'Consider CRM throttling.',
      index: 0,
    });
    assert.equal(withDelta?.conversation?.messages.length, 4);
    assert.equal(withDelta?.conversation?.messages[3]?.content, 'Consider CRM throttling.');
  });

  it('4. renders honest PostgreSQL-unavailable screen when database_unavailable error is active', () => {
    const html = renderToStaticMarkup(
      createElement(DiscoveryApp, {
        initialError: { code: 'database_unavailable', message: 'No DB' },
        skipInitialFetch: true,
      }),
    );
    assert.ok(html.includes('PostgreSQL Persistence Required'));
    assert.ok(html.includes('Retry Connection'));
  });

  it('5. renders Discovery workspace, pending AI suggestions, and validation report in English (LTR) and Persian (RTL)', () => {
    const detail = createSampleProjectDetail();
    const summary: DiscoveryProjectSummary = {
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

    const enHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'en',
        children: createElement(DiscoveryApp, {
          initialStatus: MOCK_STATUS,
          initialProjects: [summary],
          initialActiveProject: detail,
          initialStage: 'validation',
          skipInitialFetch: true,
        }),
      }),
    );

    assert.ok(enHtml.includes('Support Triage Modernization'));
    assert.ok(enHtml.includes('Chief AI Discovery Partner'));
    assert.ok(enHtml.includes('Add SLA Compliance Rate target 98%'));
    assert.ok(enHtml.includes('Accept as Fact'));
    assert.ok(enHtml.includes('Approve Business Goal'));
    assert.ok(enHtml.includes('Confirm fallback SLA threshold for peak holidays.'));
    assert.ok(!enHtml.includes('border-l-4'));

    const faHtml = renderToStaticMarkup(
      createElement(LocaleOverrideProvider, {
        locale: 'fa',
        children: createElement(DiscoveryApp, {
          initialStatus: MOCK_STATUS,
          initialProjects: [summary],
          initialActiveProject: detail,
          initialStage: 'overview',
          skipInitialFetch: true,
        }),
      }),
    );

    assert.ok(faHtml.includes('پروژه‌های اکتشاف'));
    assert.ok(faHtml.includes('همکار اکتشاف هوش ارشد'));
    assert.ok(faHtml.includes('پذیرش به‌عنوان واقعیت'));
    assert.ok(faHtml.includes('ذخیره پیش‌نویس'));
  });
});
