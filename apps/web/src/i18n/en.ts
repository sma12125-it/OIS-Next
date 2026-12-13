export const EN_TRANSLATIONS = {
  // Common UI
  'common.save': 'Save',
  'common.saving': 'Saving…',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.close': 'Close',
  'common.minimize': 'Minimize',
  'common.maximize': 'Maximize',
  'common.restore': 'Restore',
  'common.refresh': 'Refresh',
  'common.dismiss': 'Dismiss',
  'common.retry': 'Retry',
  'common.loading': 'Loading…',
  'common.enabled': 'Enabled',
  'common.disabled': 'Disabled',
  'common.active': 'Active',
  'common.open': 'Open',
  'common.minimized': 'Minimized',
  'common.closed': 'Closed',
  'common.configured': 'Configured',
  'common.notConfigured': 'Not Configured',
  'common.connected': 'Connected',
  'common.unavailable': 'Unavailable',
  'common.light': 'Light',
  'common.dark': 'Dark',
  'common.lightTheme': 'Light theme',
  'common.darkTheme': 'Dark theme',
  'common.colorTheme': 'Color theme',
  'common.apps': 'Apps',
  'common.desktop': 'Desktop',
  'common.resume': 'Resume',
  'common.workspaceReady': 'Workspace Ready',
  'common.english': 'English',
  'common.persian': 'فارسی',

  // Desktop Shell
  'desktop.brand': 'OIS Next',
  'desktop.workspaceTitle': 'Desktop Workspace',
  'desktop.showDesktop': 'Show desktop',
  'desktop.minimizeAll': 'Minimize all windows',
  'desktop.returnToApp': 'Return to {{app}}',
  'desktop.dockAriaLabel': 'Application dock',
  'desktop.applicationsHeading': 'Applications',
  'desktop.applicationsSubheading': 'Select an application to open it in the workspace.',
  'desktop.emptyTitle': 'OIS Web Desktop Environment',
  'desktop.emptyAllMinimized':
    'All open applications are minimized. Select an application in the Dock below to restore its window, or use Return in the Top Bar.',
  'desktop.emptyNoApps':
    'No applications are currently open. Launch an application from the Dock below.',
  'desktop.stateSuffixActive': ' (active)',
  'desktop.stateSuffixMinimized': ' (minimized)',
  'desktop.stateSuffixOpen': ' (open)',
  'desktop.stateSuffixClosed': ' (closed)',
  'desktop.windowMinimize': 'Minimize {{app}}',
  'desktop.windowMaximize': 'Maximize {{app}}',
  'desktop.windowRestore': 'Restore {{app}}',
  'desktop.windowClose': 'Close {{app}}',

  // Registered Desktop Applications
  'apps.chiefAi.title': 'Chief AI',
  'apps.chiefAi.subtitle': 'Strategic assistant & intake',
  'apps.chiefAi.description':
    'Clarify business objectives, explore operational problems, and structure strategic recommendations.',
  'apps.chiefAi.category': 'Intelligence',

  'apps.systemStatus.title': 'System Status',
  'apps.systemStatus.subtitle': 'Live API & database readiness',
  'apps.systemStatus.description':
    'Inspect backend liveness, PostgreSQL connectivity, and shared contract health.',
  'apps.systemStatus.category': 'Operations',

  'apps.settings.title': 'Settings',
  'apps.settings.subtitle': 'Language, theme & AI providers',
  'apps.settings.description':
    'Configure language, appearance, and server-side AI provider credentials.',
  'apps.settings.category': 'Preferences',

  // System Status Application
  'systemStatus.heading': 'Runtime & Database Readiness',
  'systemStatus.subheading':
    'Live responses from {{liveEndpoint}} and {{readyEndpoint}} validated against {{contractsPkg}}.',
  'systemStatus.checkReadiness': 'Check Readiness',
  'systemStatus.checking': 'Checking…',
  'systemStatus.requestFailed': 'Backend Health Request Failed',
  'systemStatus.requestFailedFallback': 'Unable to reach backend health endpoints.',
  'systemStatus.apiLiveness': 'Backend API Liveness',
  'systemStatus.operational': 'Operational',
  'systemStatus.probing': 'Probing…',
  'systemStatus.service': 'Service',
  'systemStatus.version': 'Version',
  'systemStatus.environment': 'Environment',
  'systemStatus.uptime': 'Process Uptime',
  'systemStatus.lastVerified': 'Last Verified',
  'systemStatus.noLiveness': 'No liveness response available.',
  'systemStatus.probingLiveness': 'Requesting API liveness contract…',
  'systemStatus.dbReadiness': 'PostgreSQL & Prisma Readiness',
  'systemStatus.overallReadiness': 'Overall Readiness',
  'systemStatus.readyHttp': 'Ready (HTTP {{code}})',
  'systemStatus.degradedHttp': 'Degraded (HTTP {{code}})',
  'systemStatus.dbProvider': 'Database Provider',
  'systemStatus.dbProviderValue': 'PostgreSQL',
  'systemStatus.dataAccessLayer': 'Data Access Layer',
  'systemStatus.dataAccessLayerValue': 'Prisma ORM',
  'systemStatus.connectionString': 'Connection String',
  'systemStatus.probeLatency': 'Probe Latency',
  'systemStatus.latencyMs': '{{ms}} ms',
  'systemStatus.probingDb': 'Evaluating database readiness contract…',
  'systemStatus.noDbResponse': 'No readiness response available.',
  'systemStatus.dbMessageConnected': 'PostgreSQL connection verified via Prisma.',
  'systemStatus.dbMessageUnconfigured':
    'DATABASE_URL is not configured. Start local PostgreSQL or supply DATABASE_URL to enable database readiness.',
  'systemStatus.dbMessageUnavailable':
    'PostgreSQL is configured but currently unreachable.',

  // Chief AI Application
  'chiefAi.title': 'Chief AI',
  'chiefAi.modeLive': 'Live AI · {{provider}} · {{model}}',
  'chiefAi.modeMock': 'Simulated (Mock) · {{model}}',
  'chiefAi.checkingProvider': 'Checking provider…',
  'chiefAi.persistenceOffline': 'Persistence Offline',
  'chiefAi.newSession': 'New Session',
  'chiefAi.sessionsTitle': 'Sessions ({{count}})',
  'chiefAi.historyAriaLabel': 'Conversation history',
  'chiefAi.conversationAriaLabel': 'Chief AI Conversation',
  'chiefAi.toggleHistory': 'Toggle session history',
  'chiefAi.refreshSessions': 'Refresh sessions',
  'chiefAi.loadingSessions': 'Loading sessions…',
  'chiefAi.noSessionsConnected':
    'No saved sessions yet. Start a conversation to define objectives and explore options.',
  'chiefAi.noSessionsUnconfigured':
    'Connect PostgreSQL to save and browse conversation sessions.',
  'chiefAi.renameInputAria': 'Rename conversation',
  'chiefAi.saveTitleAria': 'Save title',
  'chiefAi.cancelRenameAria': 'Cancel rename',
  'chiefAi.deletePrompt': 'Delete this session permanently?',
  'chiefAi.messageCount': '{{count}} messages',
  'chiefAi.renameTitle': 'Rename',
  'chiefAi.deleteTitle': 'Delete',
  'chiefAi.persistenceBannerTitle': 'PostgreSQL Persistence Not Configured',
  'chiefAi.persistenceBannerBody':
    'Conversation sessions require PostgreSQL so history survives reloads.',
  'chiefAi.retryCheck': 'Retry Check',
  'chiefAi.aiMisconfigured': 'AI Provider Misconfigured',
  'chiefAi.aiMisconfiguredHint':
    'Configure credentials or select an active provider in Settings → AI Providers.',
  'chiefAi.requestFailed': 'Request Could Not Complete',
  'chiefAi.loadingConversation': 'Loading conversation history…',
  'chiefAi.emptyHeading': 'Clarify Business Objectives & Operational Strategy',
  'chiefAi.emptyBody':
    'Describe your business goal, operational bottleneck, or organizational question. Chief AI structures tradeoffs and clarifying questions ahead of Discovery and Blueprint design.',
  'chiefAi.starter1Title': 'Clarify Business Objective',
  'chiefAi.starter1Prompt':
    'Help me structure our core business objective, target customer segment, and measurable 6-month outcomes.',
  'chiefAi.starter2Title': 'Diagnose Operational Bottleneck',
  'chiefAi.starter2Prompt':
    'We have handoff delays between sales, onboarding, and delivery. Help me identify root causes and key questions to investigate.',
  'chiefAi.starter3Title': 'Outline Initial Team Structure',
  'chiefAi.starter3Prompt':
    'Suggest how to organize core functions and decision ownership for a 15-person B2B service organization.',
  'chiefAi.userMessageAria': 'User message',
  'chiefAi.assistantMessageAria': 'Chief AI response',
  'chiefAi.senderYou': 'You',
  'chiefAi.senderChiefAi': 'Chief AI',
  'chiefAi.providerMockTag': 'Mock',
  'chiefAi.statusStreaming': 'Streaming',
  'chiefAi.statusInterrupted': 'Interrupted',
  'chiefAi.statusFailed': 'Failed',
  'chiefAi.formulating': 'Formulating response…',
  'chiefAi.noResponseContent': 'No response content generated.',
  'chiefAi.retryResponse': 'Retry Response',
  'chiefAi.composerLabel': 'Message to Chief AI',
  'chiefAi.composerPlaceholderConnected':
    'Describe your goal, operational challenge, or question… (Enter to send)',
  'chiefAi.composerPlaceholderUnconfigured':
    'PostgreSQL persistence is required before sending persisted messages.',
  'chiefAi.composerPlaceholderMisconfigured':
    'Configure the selected AI provider in Settings before sending messages.',
  'chiefAi.stop': 'Stop',
  'chiefAi.send': 'Send',
  'chiefAi.loadFailed': 'Unable to load the selected conversation.',
  'chiefAi.connectionError': 'Unable to reach Chief AI backend service.',
  'chiefAi.createFailed': 'Unable to create conversation.',
  'chiefAi.renameFailed': 'Unable to rename conversation.',
  'chiefAi.deleteFailed': 'Unable to delete conversation.',
  'chiefAi.streamFailed': 'Connection interrupted while streaming the assistant response.',

  // Settings Application
  'settings.heading': 'Workspace & Platform Settings',
  'settings.subheading':
    'Configure language, visual appearance, and server-side AI providers for OIS Next.',

  'settings.generalTitle': 'General & Environment',
  'settings.generalSubtitle': 'Runtime shell configuration and session state.',
  'settings.baselineBadge': 'M2 Platform',
  'settings.shellMode': 'Shell Mode',
  'settings.shellModeValue': 'Web Desktop Environment',
  'settings.openApps': 'Open Applications',
  'settings.themePersistence': 'Theme Persistence',
  'settings.browserLocalStorage': 'Browser Local Storage',
  'settings.directionSupport': 'Direction Support',
  'settings.directionSupportValue': 'LTR & RTL Bidirectional',

  'settings.languageTitle': 'Language & Direction',
  'settings.languageSubtitle':
    'Switch the entire OIS Next interface between English (LTR) and Persian (RTL).',
  'settings.languageLabel': 'Interface Language',
  'settings.activeLanguage': 'Active Language',
  'settings.documentDirection': 'Document Direction',
  'settings.directionLtr': 'LTR (Left-to-Right)',
  'settings.directionRtl': 'RTL (Right-to-Left)',
  'settings.languagePersistenceNote':
    'Language preference is saved locally and applies immediately across reloads.',

  'settings.appearanceTitle': 'Color Theme',
  'settings.appearanceSubtitle': 'Switch between light and dark semantic surface palettes.',
  'settings.activeTheme': 'Active Theme',
  'settings.storageKey': 'Storage Key',
  'settings.contrastStandard': 'Contrast Standard',
  'settings.contrastStandardValue': 'WCAG AA Semantic Tokens',
  'settings.themeResetNote': 'Overrides follow browser color-scheme preference when reset.',
  'settings.useSystemTheme': 'Use System Theme',

  // AI Providers in Settings
  'settings.aiTitle': 'AI Providers',
  'settings.aiSubtitle':
    'Configure Gemini, Ollama, and ChatGPT / OpenAI credentials securely on the backend and choose which provider powers Chief AI.',
  'settings.aiLoading': 'Loading AI provider settings…',
  'settings.aiRefresh': 'Refresh',
  'settings.activeProviderTitle': 'Active Chief AI Provider',
  'settings.activeProviderSubtitle':
    'Changes take effect immediately for new Chief AI messages without restarting the server.',
  'settings.activeProviderSourceDb': 'Saved selection',
  'settings.activeProviderSourceEnv': 'Environment default',
  'settings.activeProviderSourceDefault': 'Default mock mode',
  'settings.selectProviderButton': 'Set Active',
  'settings.activeBadge': 'Active Provider',
  'settings.mockProviderTitle': 'Mock Mode (Development & Testing)',
  'settings.mockProviderDesc':
    'Deterministic simulated responses with zero external API calls or billing.',
  'settings.persistenceWarningTitle': 'PostgreSQL Persistence Unavailable',
  'settings.persistenceWarningBody':
    'Provider settings and encrypted API keys require a connected PostgreSQL database.',
  'settings.encryptionStatusTitle': 'Secret Storage Encryption',
  'settings.encryptionActive': 'AES-256-GCM Active (Key ID: {{keyId}})',
  'settings.encryptionMissing':
    'Server encryption key (OIS_ENCRYPTION_KEY) is not configured. API keys cannot be saved until set on the server.',
  'settings.encryptionInvalid':
    'Server encryption key (OIS_ENCRYPTION_KEY) is invalid. Provide a valid 32-byte hex or base64 key.',
  'settings.rotateKeys': 'Rotate Encrypted Keys',
  'settings.rotatingKeys': 'Rotating…',
  'settings.rotateKeysDone': 'Re-encrypted {{count}} provider credential(s) with key {{keyId}}.',

  'settings.provider.gemini.name': 'Google Gemini',
  'settings.provider.gemini.desc': 'Cloud AI models via the Gemini REST/SSE API.',
  'settings.provider.openai.name': 'ChatGPT / OpenAI',
  'settings.provider.openai.desc':
    'OpenAI API or any OpenAI-compatible chat completions endpoint.',
  'settings.provider.ollama.name': 'Ollama',
  'settings.provider.ollama.desc':
    'Self-hosted local or private-network models via Ollama OpenAI-compatible API.',

  'settings.provider.ollamaNetworkNote':
    'Network note: Ollama runs relative to the backend server host. When the backend runs remotely, localhost points to the backend container—not your browser device.',
  'settings.provider.enabledLabel': 'Enable this provider',
  'settings.provider.apiKeyLabel': 'API Key',
  'settings.provider.apiKeyOptionalLabel': 'API Key (Optional)',
  'settings.provider.apiKeyStoredPlaceholder': '•••••••••••• (Stored encrypted on server)',
  'settings.provider.apiKeyPlaceholder': 'Enter API key…',
  'settings.provider.showKey': 'Show API key',
  'settings.provider.hideKey': 'Hide API key',
  'settings.provider.clearStoredKey': 'Remove saved API key on save',
  'settings.provider.modelLabel': 'Model Identifier',
  'settings.provider.baseUrlLabel': 'API Endpoint / Base URL',
  'settings.provider.advancedToggle': 'Advanced Endpoint Options',
  'settings.provider.credentialSource': 'Credential Source',
  'settings.provider.sourceStored': 'Encrypted in PostgreSQL',
  'settings.provider.sourceEnv': 'Server Environment Variable',
  'settings.provider.sourceNone': 'Not Set',
  'settings.provider.lastTest': 'Last Connection Test',
  'settings.provider.neverTested': 'Not tested yet',
  'settings.provider.testPassed': 'Passed',
  'settings.provider.testFailed': 'Failed',
  'settings.provider.save': 'Save Configuration',
  'settings.provider.saving': 'Saving…',
  'settings.provider.test': 'Test Connection',
  'settings.provider.testing': 'Testing…',
  'settings.provider.clear': 'Clear Configuration',
  'settings.provider.confirmClear': 'Confirm Clear',
  'settings.provider.savedMsg': 'Configuration saved for {{provider}}.',
  'settings.provider.clearedMsg': 'Saved configuration removed for {{provider}}.',
  'settings.provider.activatedMsg': '{{provider}} is now the active Chief AI provider.',
  'settings.provider.validationUrl': 'Base URL must begin with http:// or https://.',
  'settings.provider.validationModel': 'Model identifier must not exceed 200 characters.',
  'settings.provider.testSuccessMsg':
    'Connection succeeded ({{latencyMs}} ms) using model {{model}}.',
  'settings.provider.testFailPrefix': 'Connection test failed',

  // Normalized API Error Localization
  'errors.database_unavailable':
    'PostgreSQL database is not connected or reachable right now.',
  'errors.database_schema_missing':
    'Database tables are not initialized. Run migrations and retry.',
  'errors.encryption_key_missing':
    'Server encryption key (OIS_ENCRYPTION_KEY) is missing. Saving API keys requires an encryption key on the backend.',
  'errors.encryption_key_invalid':
    'Server encryption key (OIS_ENCRYPTION_KEY) is invalid. Configure a 32-byte key on the backend.',
  'errors.encryption_key_mismatch':
    'Stored API key cannot be decrypted with the current server encryption key.',
  'errors.decryption_failed':
    'Failed to decrypt stored provider credentials. Re-save or verify OIS_ENCRYPTION_KEY.',
  'errors.configuration_error':
    'Selected AI provider is not fully configured or is disabled. Review AI Providers in Settings.',
  'errors.authentication_error':
    'AI provider authentication failed. Check the configured API key.',
  'errors.rate_limited':
    'AI provider rate limit reached. Please wait briefly and try again.',
  'errors.timeout': 'The AI provider request timed out before completing.',
  'errors.aborted': 'Generation was cancelled.',
  'errors.provider_unavailable':
    'Unable to reach the configured AI provider endpoint.',
  'errors.provider_disabled':
    'This AI provider is disabled in Settings.',
  'errors.provider_error':
    'The AI provider returned an unexpected error.',
  'errors.stream_in_progress':
    'Another response is currently streaming for this conversation.',
  'errors.invalid_request':
    'The request contains invalid or missing input values.',
  'errors.not_found': 'The requested item was not found.',
  'errors.invalid_state': 'This action is not valid in the current state.',
} as const;

export type TranslationKey = keyof typeof EN_TRANSLATIONS;
export type TranslationDictionary = Record<TranslationKey, string>;
