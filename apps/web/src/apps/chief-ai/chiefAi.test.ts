import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

(globalThis as { React?: typeof React }).React = React;
import type {
  ChiefAiConversationDetail,
  ChiefAiConversationSummary,
  ChiefAiStatusResponse,
} from '@ois/contracts';
import { getDesktopApp } from '../../desktop/registry.ts';
import { createDesktopStore, selectWindowByAppId } from '../../desktop/store.ts';
import { createSseEventParser } from '../../lib/chiefAiClient.ts';
import { applyChiefAiSseEventToDetail, ChiefAiApp } from './ChiefAiApp.tsx';

const MOCK_STATUS: ChiefAiStatusResponse = {
  ai: {
    mode: 'mock',
    provider: 'mock',
    model: 'mock-ois-v1',
    streaming: true,
    configured: true,
    message: 'Mock provider active',
  },
  persistence: {
    status: 'connected',
    persistent: true,
    provider: 'postgresql',
    message: 'Connected',
  },
};

const UNCONFIGURED_STATUS: ChiefAiStatusResponse = {
  ...MOCK_STATUS,
  persistence: {
    status: 'unconfigured',
    persistent: false,
    provider: 'postgresql',
    message: 'DATABASE_URL is not configured.',
  },
};

describe('Chief AI Desktop Integration & UI States', () => {
  it('1. integrates Chief AI into Desktop Registry and Window Manager', () => {
    const appDef = getDesktopApp('chief-ai');
    assert.equal(appDef.id, 'chief-ai');
    assert.equal(appDef.title, 'Chief AI');

    const store = createDesktopStore('light');
    store.getState().openApp('chief-ai');
    const win = selectWindowByAppId(store.getState(), 'chief-ai');
    assert.ok(win);
    assert.equal(store.getState().activeWindowId, win.windowId);
  });

  it('2. renders empty state, starter prompts, and honest PostgreSQL-unconfigured banner', () => {
    const html = renderToStaticMarkup(
      createElement(ChiefAiApp, {
        initialStatus: UNCONFIGURED_STATUS,
        initialConversations: [],
        initialConversation: null,
        skipInitialFetch: true,
      }),
    );

    assert.ok(html.includes('Clarify Business Objectives'));
    assert.ok(html.includes('PostgreSQL Persistence Not Configured'));
    assert.ok(html.includes('Retry Check'));
    assert.ok(html.includes('Simulated (Mock)'));
    assert.ok(html.includes('New Session'));
    assert.ok(!html.includes('border-l-4'));
  });

  it('3. renders conversation list, streamed/persisted messages, and retry/stop controls cleanly', () => {
    const now = new Date().toISOString();
    const conversations: ChiefAiConversationSummary[] = [
      {
        id: 'conv-1',
        title: 'Market Expansion Plan',
        messageCount: 2,
        lastMessagePreview: 'Let us clarify target regions.',
        createdAt: now,
        updatedAt: now,
      },
    ];

    const detail: ChiefAiConversationDetail = {
      id: 'conv-1',
      title: 'Market Expansion Plan',
      createdAt: now,
      updatedAt: now,
      messages: [
        {
          id: 'm1',
          conversationId: 'conv-1',
          sequence: 1,
          role: 'user',
          content: 'بررسی ورود به بازار جدید',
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
          content: 'Partial strategic response',
          status: 'interrupted',
          provider: 'mock',
          model: 'mock-ois-v1',
          errorCode: 'aborted',
          errorMessage: 'Generation cancelled by user.',
          createdAt: now,
          updatedAt: now,
        },
      ],
    };

    const html = renderToStaticMarkup(
      createElement(ChiefAiApp, {
        initialStatus: MOCK_STATUS,
        initialConversations: conversations,
        initialConversation: detail,
        initialError: {
          code: 'aborted',
          message: 'Generation cancelled by user.',
          retryable: true,
        },
        skipInitialFetch: true,
      }),
    );

    assert.ok(html.includes('Market Expansion Plan'));
    assert.ok(html.includes('بررسی ورود به بازار جدید'));
    assert.ok(html.includes('Partial strategic response'));
    assert.ok(html.includes('Interrupted'));
    assert.ok(html.includes('Retry Response'));
    assert.ok(html.includes('dir="auto"'));
    // Logical RTL-safe utilities & semantic theme tokens
    assert.ok(html.includes('border-e'));
    assert.ok(html.includes('text-start'));
    assert.ok(html.includes('bg-ois-surface'));
    assert.ok(html.includes('text-ois-text'));
  });

  it('4. parses split SSE frames and applies session/delta/completed without duplicate messages', () => {
    const events: string[] = [];
    let detail: ChiefAiConversationDetail | null = null;
    const now = new Date().toISOString();

    const parser = createSseEventParser((event) => {
      events.push(event.type);
      detail = applyChiefAiSseEventToDetail(detail, event);
    });

    const sessionPayload = JSON.stringify({
      type: 'session',
      conversationId: 'conv-1',
      conversationTitle: 'Strategic Plan',
      userMessage: {
        id: 'u1',
        conversationId: 'conv-1',
        sequence: 1,
        role: 'user',
        content: 'Define goals',
        status: 'completed',
        provider: null,
        model: null,
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
      assistantMessage: {
        id: 'a1',
        conversationId: 'conv-1',
        sequence: 2,
        role: 'assistant',
        content: '',
        status: 'streaming',
        provider: 'mock',
        model: 'mock-ois-v1',
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
      aiMode: 'mock',
      provider: 'mock',
      model: 'mock-ois-v1',
    });

    const delta1 = JSON.stringify({
      type: 'delta',
      conversationId: 'conv-1',
      messageId: 'a1',
      text: 'Goal 1: ',
      index: 0,
    });
    const delta2 = JSON.stringify({
      type: 'delta',
      conversationId: 'conv-1',
      messageId: 'a1',
      text: 'Retention',
      index: 1,
    });
    const completed = JSON.stringify({
      type: 'completed',
      conversationId: 'conv-1',
      message: {
        id: 'a1',
        conversationId: 'conv-1',
        sequence: 2,
        role: 'assistant',
        content: 'Goal 1: Retention',
        status: 'completed',
        provider: 'mock',
        model: 'mock-ois-v1',
        errorCode: null,
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      },
    });

    // Feed split TCP chunks
    const raw = `event: session\ndata: ${sessionPayload}\n\nevent: delta\ndata: ${delta1}\n\nevent: delta\ndata: ${delta2}\n\nevent: completed\ndata: ${completed}\n\n`;
    parser.push(raw.slice(0, 45));
    parser.push(raw.slice(45, 220));
    parser.push(raw.slice(220));
    parser.flush();

    assert.deepEqual(events, ['session', 'delta', 'delta', 'completed']);
    const finalDetail = detail as ChiefAiConversationDetail | null;
    assert.ok(finalDetail);
    assert.equal(finalDetail.messages.length, 2);
    assert.equal(finalDetail.messages[1]?.content, 'Goal 1: Retention');
    assert.equal(finalDetail.messages[1]?.status, 'completed');
  });
});
