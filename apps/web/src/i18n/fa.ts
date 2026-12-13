import type { TranslationDictionary } from './en.ts';

export const FA_TRANSLATIONS: TranslationDictionary = {
  // Common UI
  'common.save': 'ذخیره',
  'common.saving': 'در حال ذخیره…',
  'common.cancel': 'انصراف',
  'common.delete': 'حذف',
  'common.close': 'بستن',
  'common.minimize': 'کوچک‌سازی',
  'common.maximize': 'بزرگ‌سازی',
  'common.restore': 'بازگردانی',
  'common.refresh': 'به‌روزرسانی',
  'common.dismiss': 'بستن پیام',
  'common.retry': 'تلاش مجدد',
  'common.loading': 'در حال بارگذاری…',
  'common.enabled': 'فعال',
  'common.disabled': 'غیرفعال',
  'common.active': 'فعال',
  'common.open': 'باز',
  'common.minimized': 'کوچک‌شده',
  'common.closed': 'بسته',
  'common.configured': 'پیکربندی‌شده',
  'common.notConfigured': 'پیکربندی‌نشده',
  'common.connected': 'متصل',
  'common.unavailable': 'دردسترس نیست',
  'common.light': 'روشن',
  'common.dark': 'تیره',
  'common.lightTheme': 'پوسته روشن',
  'common.darkTheme': 'پوسته تیره',
  'common.colorTheme': 'پوسته رنگی',
  'common.apps': 'برنامه‌ها',
  'common.desktop': 'میزکار',
  'common.resume': 'ادامه',
  'common.workspaceReady': 'میزکار آماده است',
  'common.english': 'English',
  'common.persian': 'فارسی',

  // Desktop Shell
  'desktop.brand': 'OIS Next',
  'desktop.workspaceTitle': 'فضای کاری میزکار',
  'desktop.showDesktop': 'نمایش میزکار',
  'desktop.minimizeAll': 'کوچک‌سازی همه پنجره‌ها',
  'desktop.returnToApp': 'بازگشت به {{app}}',
  'desktop.dockAriaLabel': 'نوار دسترسی برنامه‌ها',
  'desktop.applicationsHeading': 'برنامه‌ها',
  'desktop.applicationsSubheading': 'برای باز کردن برنامه در فضای کاری، آن را انتخاب کنید.',
  'desktop.emptyTitle': 'محیط میزکار وب OIS',
  'desktop.emptyAllMinimized':
    'همه برنامه‌های باز کوچک شده‌اند. برای بازگردانی پنجره، یک برنامه را از نوار پایین انتخاب کنید یا از دکمه بازگشت در نوار بالا استفاده کنید.',
  'desktop.emptyNoApps':
    'در حال حاضر برنامه‌ای باز نیست. یک برنامه را از نوار پایین اجرا کنید.',
  'desktop.stateSuffixActive': ' (فعال)',
  'desktop.stateSuffixMinimized': ' (کوچک‌شده)',
  'desktop.stateSuffixOpen': ' (باز)',
  'desktop.stateSuffixClosed': ' (بسته)',
  'desktop.windowMinimize': 'کوچک‌سازی {{app}}',
  'desktop.windowMaximize': 'بزرگ‌سازی {{app}}',
  'desktop.windowRestore': 'بازگردانی {{app}}',
  'desktop.windowClose': 'بستن {{app}}',

  // Registered Desktop Applications
  'apps.chiefAi.title': 'هوش مرکزی',
  'apps.chiefAi.subtitle': 'دستیار راهبردی و دریافت هدف',
  'apps.chiefAi.description':
    'شفاف‌سازی اهداف کسب‌وکار، بررسی گلوگاه‌های عملیاتی و تدوین پیشنهادهای راهبردی.',
  'apps.chiefAi.category': 'هوشمندی',

  'apps.systemStatus.title': 'وضعیت سامانه',
  'apps.systemStatus.subtitle': 'پایش API و آمادگی پایگاه داده',
  'apps.systemStatus.description':
    'بررسی وضعیت زنده‌بودن سرویس، اتصال PostgreSQL و سلامت قراردادهای مشترک.',
  'apps.systemStatus.category': 'عملیات',

  'apps.settings.title': 'تنظیمات',
  'apps.settings.subtitle': 'زبان، پوسته و ارائه‌دهندگان هوش مصنوعی',
  'apps.settings.description':
    'پیکربندی زبان، ظاهر و اعتبارنامه‌های امن ارائه‌دهندگان هوش مصنوعی در سرور.',
  'apps.settings.category': 'ترجیحات',

  // System Status Application
  'systemStatus.heading': 'آمادگی زمان اجرا و پایگاه داده',
  'systemStatus.subheading':
    'پاسخ‌های زنده از {{liveEndpoint}} و {{readyEndpoint}} با اعتبارسنجی قرارداد {{contractsPkg}}.',
  'systemStatus.checkReadiness': 'بررسی آمادگی',
  'systemStatus.checking': 'در حال بررسی…',
  'systemStatus.requestFailed': 'درخواست وضعیت سرویس ناموفق بود',
  'systemStatus.requestFailedFallback': 'امکان برقراری ارتباط با مسیرهای سلامت سرور وجود ندارد.',
  'systemStatus.apiLiveness': 'وضعیت سرویس API',
  'systemStatus.operational': 'عملیاتی',
  'systemStatus.probing': 'در حال پایش…',
  'systemStatus.service': 'سرویس',
  'systemStatus.version': 'نسخه',
  'systemStatus.environment': 'محیط اجرا',
  'systemStatus.uptime': 'مدت‌زمان فعالیت',
  'systemStatus.lastVerified': 'آخرین بررسی',
  'systemStatus.noLiveness': 'پاسخی از وضعیت سرویس دریافت نشد.',
  'systemStatus.probingLiveness': 'در حال استعلام قرارداد سلامت API…',
  'systemStatus.dbReadiness': 'آمادگی PostgreSQL و Prisma',
  'systemStatus.overallReadiness': 'آمادگی کلی',
  'systemStatus.readyHttp': 'آماده (HTTP {{code}})',
  'systemStatus.degradedHttp': 'کاهش‌یافته (HTTP {{code}})',
  'systemStatus.dbProvider': 'موتور پایگاه داده',
  'systemStatus.dbProviderValue': 'PostgreSQL',
  'systemStatus.dataAccessLayer': 'لایه دسترسی داده',
  'systemStatus.dataAccessLayerValue': 'Prisma ORM',
  'systemStatus.connectionString': 'رشته اتصال',
  'systemStatus.probeLatency': 'تاخیر بررسی',
  'systemStatus.latencyMs': '{{ms}} میلی‌ثانیه',
  'systemStatus.probingDb': 'در حال ارزیابی آمادگی پایگاه داده…',
  'systemStatus.noDbResponse': 'پاسخی از آمادگی پایگاه داده در دسترس نیست.',
  'systemStatus.dbMessageConnected': 'اتصال PostgreSQL از طریق Prisma تایید شد.',
  'systemStatus.dbMessageUnconfigured':
    'متغیر DATABASE_URL تنظیم نشده است. برای فعال‌سازی پایگاه داده، PostgreSQL را متصل کنید.',
  'systemStatus.dbMessageUnavailable':
    'PostgreSQL پیکربندی شده اما در حال حاضر قابل دسترس نیست.',

  // Chief AI Application
  'chiefAi.title': 'هوش مرکزی',
  'chiefAi.modeLive': 'هوش زنده · {{provider}} · {{model}}',
  'chiefAi.modeMock': 'حالت شبیه‌سازی (Mock) · {{model}}',
  'chiefAi.checkingProvider': 'در حال بررسی ارائه‌دهنده…',
  'chiefAi.persistenceOffline': 'ذخیره‌سازی غیرفعال',
  'chiefAi.newSession': 'گفت‌وگوی جدید',
  'chiefAi.sessionsTitle': 'گفت‌وگوها ({{count}})',
  'chiefAi.historyAriaLabel': 'تاریخچه گفت‌وگوها',
  'chiefAi.conversationAriaLabel': 'گفت‌وگوی هوش مرکزی',
  'chiefAi.toggleHistory': 'نمایش یا پنهان‌سازی تاریخچه گفت‌وگوها',
  'chiefAi.refreshSessions': 'به‌روزرسانی فهرست گفت‌وگوها',
  'chiefAi.loadingSessions': 'در حال بارگذاری گفت‌وگوها…',
  'chiefAi.noSessionsConnected':
    'هنوز گفت‌وگویی ذخیره نشده است. برای تبیین اهداف و بررسی گزینه‌ها یک گفت‌وگو آغاز کنید.',
  'chiefAi.noSessionsUnconfigured':
    'برای ذخیره و مرور تاریخچه گفت‌وگوها، PostgreSQL را متصل کنید.',
  'chiefAi.renameInputAria': 'تغییر نام گفت‌وگو',
  'chiefAi.saveTitleAria': 'ذخیره عنوان',
  'chiefAi.cancelRenameAria': 'لغو تغییر نام',
  'chiefAi.deletePrompt': 'این گفت‌وگو برای همیشه حذف شود؟',
  'chiefAi.messageCount': '{{count}} پیام',
  'chiefAi.renameTitle': 'تغییر نام',
  'chiefAi.deleteTitle': 'حذف',
  'chiefAi.persistenceBannerTitle': 'ذخیره‌سازی PostgreSQL پیکربندی نشده است',
  'chiefAi.persistenceBannerBody':
    'برای ماندگاری تاریخچه گفت‌وگوها پس از بارگذاری مجدد صفحه، اتصال PostgreSQL لازم است.',
  'chiefAi.retryCheck': 'بررسی مجدد',
  'chiefAi.aiMisconfigured': 'پیکربندی ارائه‌دهنده هوش مصنوعی ناقص است',
  'chiefAi.aiMisconfiguredHint':
    'اعتبارنامه‌ها را تنظیم کنید یا از مسیر تنظیمات ← ارائه‌دهندگان هوش مصنوعی یک ارائه‌دهنده فعال انتخاب کنید.',
  'chiefAi.requestFailed': 'درخواست تکمیل نشد',
  'chiefAi.loadingConversation': 'در حال بارگذاری تاریخچه گفت‌وگو…',
  'chiefAi.emptyHeading': 'تبیین اهداف کسب‌وکار و راهبرد عملیاتی',
  'chiefAi.emptyBody':
    'هدف کسب‌وکار، گلوگاه عملیاتی یا پرسش سازمانی خود را بنویسید. هوش مرکزی پیش از مراحل کشف و طراحی نقشه، مبادلات و پرسش‌های کلیدی را ساختاردهی می‌کند.',
  'chiefAi.starter1Title': 'تبیین هدف کسب‌وکار',
  'chiefAi.starter1Prompt':
    'به من کمک کن هدف اصلی کسب‌وکار، بخش مشتریان هدف و نتایج قابل اندازه‌گیری ۶ماهه را ساختاردهی کنم.',
  'chiefAi.starter2Title': 'تحلیل گلوگاه عملیاتی',
  'chiefAi.starter2Prompt':
    'در انتقال کار بین فروش، استقرار و تحویل تاخیر داریم. برای شناسایی ریشه‌ها و پرسش‌های کلیدی کمک کن.',
  'chiefAi.starter3Title': 'طراحی ساختار اولیه تیم',
  'chiefAi.starter3Prompt':
    'پیشنهاد بده برای یک سازمان خدماتی ۱۵ نفره B2B کارکردهای اصلی و مالکیت تصمیم‌ها چگونه سازماندهی شوند.',
  'chiefAi.userMessageAria': 'پیام کاربر',
  'chiefAi.assistantMessageAria': 'پاسخ هوش مرکزی',
  'chiefAi.senderYou': 'شما',
  'chiefAi.senderChiefAi': 'هوش مرکزی',
  'chiefAi.providerMockTag': 'شبیه‌سازی',
  'chiefAi.statusStreaming': 'در حال دریافت',
  'chiefAi.statusInterrupted': 'متوقف‌شده',
  'chiefAi.statusFailed': 'ناموفق',
  'chiefAi.formulating': 'در حال تدوین پاسخ…',
  'chiefAi.noResponseContent': 'محتوایی برای پاسخ تولید نشد.',
  'chiefAi.retryResponse': 'ارسال مجدد پاسخ',
  'chiefAi.composerLabel': 'پیام به هوش مرکزی',
  'chiefAi.composerPlaceholderConnected':
    'هدف، چالش عملیاتی یا پرسش خود را بنویسید… (Enter برای ارسال)',
  'chiefAi.composerPlaceholderUnconfigured':
    'برای ارسال و ذخیره پیام‌ها، اتصال PostgreSQL لازم است.',
  'chiefAi.composerPlaceholderMisconfigured':
    'پیش از ارسال پیام، ارائه‌دهنده انتخاب‌شده را در تنظیمات پیکربندی کنید.',
  'chiefAi.stop': 'توقف',
  'chiefAi.send': 'ارسال',
  'chiefAi.loadFailed': 'بارگذاری گفت‌وگوی انتخاب‌شده ناموفق بود.',
  'chiefAi.connectionError': 'امکان اتصال به سرویس هوش مرکزی وجود ندارد.',
  'chiefAi.createFailed': 'ایجاد گفت‌وگوی جدید ناموفق بود.',
  'chiefAi.renameFailed': 'تغییر نام گفت‌وگو ناموفق بود.',
  'chiefAi.deleteFailed': 'حذف گفت‌وگو ناموفق بود.',
  'chiefAi.streamFailed': 'ارتباط هنگام دریافت جریانی پاسخ قطع شد.',

  // Settings Application
  'settings.heading': 'تنظیمات محیط کار و سامانه',
  'settings.subheading':
    'زبان رابط کاربری، پوسته ظاهری و پیکربندی سمت سرور ارائه‌دهندگان هوش مصنوعی را مدیریت کنید.',

  'settings.generalTitle': 'تنظیمات عمومی و محیط اجرا',
  'settings.generalSubtitle': 'پیکربندی محیط میزکار و وضعیت نشست فعلی.',
  'settings.baselineBadge': 'پلتفرم M2',
  'settings.shellMode': 'حالت پوسته',
  'settings.shellModeValue': 'محیط میزکار وب',
  'settings.openApps': 'برنامه‌های باز',
  'settings.themePersistence': 'ذخیره‌سازی پوسته',
  'settings.browserLocalStorage': 'حافظه محلی مرورگر',
  'settings.directionSupport': 'پشتیبانی جهت نوشتار',
  'settings.directionSupportValue': 'دوزبانه چپ‌به‌راست و راست‌به‌چپ',

  'settings.languageTitle': 'زبان و جهت نمایش',
  'settings.languageSubtitle':
    'زبان کل محیط OIS Next را بین انگلیسی (LTR) و فارسی (RTL) تغییر دهید.',
  'settings.languageLabel': 'زبان رابط کاربری',
  'settings.activeLanguage': 'زبان فعال',
  'settings.documentDirection': 'جهت صفحه',
  'settings.directionLtr': 'چپ‌به‌راست (LTR)',
  'settings.directionRtl': 'راست‌به‌چپ (RTL)',
  'settings.languagePersistenceNote':
    'زبان انتخاب‌شده در مرورگر ذخیره می‌شود و پس از بارگذاری مجدد نیز حفظ می‌گردد.',

  'settings.appearanceTitle': 'پوسته رنگی',
  'settings.appearanceSubtitle': 'تغییر بین پوسته روشن و تیره با نشانه‌های معنایی.',
  'settings.activeTheme': 'پوسته فعال',
  'settings.storageKey': 'کلید ذخیره‌سازی',
  'settings.contrastStandard': 'استاندارد کنتراست',
  'settings.contrastStandardValue': 'نشانه‌های معنایی WCAG AA',
  'settings.themeResetNote': 'با بازنشانی، پوسته از تنظیمات پیش‌فرض مرورگر پیروی می‌کند.',
  'settings.useSystemTheme': 'استفاده از پوسته سامانه',

  // AI Providers in Settings
  'settings.aiTitle': 'ارائه‌دهندگان هوش مصنوعی',
  'settings.aiSubtitle':
    'کلیدها و تنظیمات Gemini، Ollama و ChatGPT / OpenAI را به‌صورت امن در سرور ذخیره کنید و ارائه‌دهنده فعال هوش مرکزی را برگزینید.',
  'settings.aiLoading': 'در حال بارگذاری تنظیمات ارائه‌دهندگان…',
  'settings.aiRefresh': 'به‌روزرسانی',
  'settings.activeProviderTitle': 'ارائه‌دهنده فعال هوش مرکزی',
  'settings.activeProviderSubtitle':
    'تغییر ارائه‌دهنده فعال بلافاصله و بدون نیاز به راه‌اندازی مجدد سرور بر درخواست‌های بعدی اعمال می‌شود.',
  'settings.activeProviderSourceDb': 'انتخاب ذخیره‌شده در پایگاه داده',
  'settings.activeProviderSourceEnv': 'پیش‌فرض متغیر محیطی سرور',
  'settings.activeProviderSourceDefault': 'حالت شبیه‌سازی پیش‌فرض',
  'settings.selectProviderButton': 'فعال‌سازی',
  'settings.activeBadge': 'ارائه‌دهنده فعال',
  'settings.mockProviderTitle': 'حالت شبیه‌سازی (توسعه و آزمون)',
  'settings.mockProviderDesc':
    'پاسخ‌های شبیه‌سازی‌شده قطعی بدون تماس با سرویس خارجی یا مصرف هزینه.',
  'settings.persistenceWarningTitle': 'ذخیره‌سازی PostgreSQL در دسترس نیست',
  'settings.persistenceWarningBody':
    'برای ذخیره پیکربندی ارائه‌دهندگان و کلیدهای رمزنگاری‌شده، اتصال PostgreSQL لازم است.',
  'settings.encryptionStatusTitle': 'رمزنگاری ذخیره‌سازی کلیدها',
  'settings.encryptionActive': 'رمزنگاری AES-256-GCM فعال است (شناسه کلید: {{keyId}})',
  'settings.encryptionMissing':
    'کلید رمزنگاری سرور (OIS_ENCRYPTION_KEY) تنظیم نشده است. تا زمان تنظیم این کلید در سرور، امکان ذخیره کلیدهای API وجود ندارد.',
  'settings.encryptionInvalid':
    'کلید رمزنگاری سرور (OIS_ENCRYPTION_KEY) نامعتبر است. یک کلید ۳۲ بایتی هگز یا Base64 معتبر تنظیم کنید.',
  'settings.rotateKeys': 'چرخش کلیدهای رمزنگاری',
  'settings.rotatingKeys': 'در حال چرخش کلیدها…',
  'settings.rotateKeysDone': '{{count}} اعتبارنامه با کلید جدید {{keyId}} بازرمزنگاری شد.',

  'settings.provider.gemini.name': 'گوگل جمینای (Gemini)',
  'settings.provider.gemini.desc': 'مدل‌های ابری جمینای از طریق API رسمی REST/SSE.',
  'settings.provider.openai.name': 'چت‌جی‌پی‌تی / OpenAI',
  'settings.provider.openai.desc':
    'API رسمی OpenAI یا هر سرویس سازگار با استاندارد Chat Completions.',
  'settings.provider.ollama.name': 'اولاما (Ollama)',
  'settings.provider.ollama.desc':
    'مدل‌های محلی یا شبکه خصوصی سازمان از طریق سرویس Ollama در دسترس سرور.',

  'settings.provider.ollamaNetworkNote':
    'نکته شبکه: سرویس Ollama باید از میزبان سرور بک‌اند قابل دسترسی باشد. در استقرارهای از راه‌دور، نشانی localhost به سرور بک‌اند اشاره می‌کند نه دستگاه مرورگر کاربر.',
  'settings.provider.enabledLabel': 'فعال‌سازی این ارائه‌دهنده',
  'settings.provider.apiKeyLabel': 'کلید API',
  'settings.provider.apiKeyOptionalLabel': 'کلید API (اختیاری)',
  'settings.provider.apiKeyStoredPlaceholder': '•••••••••••• (به‌صورت رمزنگاری‌شده در سرور ذخیره شده)',
  'settings.provider.apiKeyPlaceholder': 'کلید API را وارد کنید…',
  'settings.provider.showKey': 'نمایش کلید API',
  'settings.provider.hideKey': 'پنهان‌کردن کلید API',
  'settings.provider.clearStoredKey': 'حذف کلید API ذخیره‌شده هنگام ذخیره',
  'settings.provider.modelLabel': 'شناسه مدل',
  'settings.provider.baseUrlLabel': 'نشانی پایه API (Base URL)',
  'settings.provider.advancedToggle': 'تنظیمات پیشرفته نشانی سرویس',
  'settings.provider.credentialSource': 'منبع اعتبارنامه',
  'settings.provider.sourceStored': 'رمزنگاری‌شده در PostgreSQL',
  'settings.provider.sourceEnv': 'متغیر محیطی سرور',
  'settings.provider.sourceNone': 'تنظیم‌نشده',
  'settings.provider.lastTest': 'آخرین آزمون اتصال',
  'settings.provider.neverTested': 'هنوز آزموده نشده',
  'settings.provider.testPassed': 'موفق',
  'settings.provider.testFailed': 'ناموفق',
  'settings.provider.save': 'ذخیره پیکربندی',
  'settings.provider.saving': 'در حال ذخیره…',
  'settings.provider.test': 'آزمون اتصال',
  'settings.provider.testing': 'در حال آزمون…',
  'settings.provider.clear': 'پاک‌سازی پیکربندی',
  'settings.provider.confirmClear': 'تایید پاک‌سازی',
  'settings.provider.savedMsg': 'پیکربندی {{provider}} ذخیره شد.',
  'settings.provider.clearedMsg': 'پیکربندی ذخیره‌شده {{provider}} حذف شد.',
  'settings.provider.activatedMsg': '{{provider}} به‌عنوان ارائه‌دهنده فعال هوش مرکزی انتخاب شد.',
  'settings.provider.validationUrl': 'نشانی پایه باید با http:// یا https:// آغاز شود.',
  'settings.provider.validationModel': 'شناسه مدل نباید بیش از ۲۰۰ نویسه باشد.',
  'settings.provider.testSuccessMsg':
    'اتصال با موفقیت برقرار شد ({{latencyMs}} میلی‌ثانیه) با مدل {{model}}.',
  'settings.provider.testFailPrefix': 'آزمون اتصال ناموفق بود',
  'settings.provider.geminiFetchModels': 'دریافت مدل‌ها',
  'settings.provider.geminiRefreshModels': 'به‌روزرسانی مدل‌ها',
  'settings.provider.geminiLoadingModels': 'در حال دریافت مدل‌ها…',
  'settings.provider.geminiKeyRequiredHint':
    'پیش از دریافت فهرست مدل‌های در دسترس، کلید API جمینای را ذخیره کنید.',
  'settings.provider.geminiFetchHint':
    'فهرست مدل‌های زنده جمینای را با کلید API پیکربندی‌شده از گوگل دریافت کنید.',
  'settings.provider.geminiSearchPlaceholder': 'جست‌وجوی مدل جمینای با نام یا شناسه…',
  'settings.provider.geminiSelectPlaceholder': 'یک مدل سازگار جمینای انتخاب کنید…',
  'settings.provider.geminiChangeModel': 'انتخاب مدل',
  'settings.provider.geminiClosePicker': 'بستن فهرست مدل‌ها',
  'settings.provider.geminiCompatibleCount': '{{count}} مدل سازگار',
  'settings.provider.geminiNoMatches': 'هیچ مدل سازگار جمینای با جست‌وجوی شما مطابقت ندارد.',
  'settings.provider.geminiNoCompatible':
    'هیچ مدل سازگار با تولید متن برای این کلید API بازگردانده نشد.',
  'settings.provider.geminiSavedModelUnavailable':
    'مدل ذخیره‌شده «{{model}}» در فهرست دریافتی اخیر در دسترس نیست یا سازگار نیست. لطفاً یک مدل در دسترس از زیر انتخاب کنید.',
  'settings.provider.geminiSelectedValidationRequired':
    'پیش از ذخیره یا آزمون اتصال، یک مدل سازگار و معتبر جمینای انتخاب کنید.',
  'settings.provider.geminiIncompatibleToggle': 'مدل‌های ناسازگار یا غیرمتنی ({{count}})',
  'settings.provider.geminiMethodsLabel': 'قابلیت‌ها',
  'settings.provider.geminiTokenLimitsLabel': 'محدودیت توکن',
  'settings.provider.geminiInputTokens': 'ورودی: {{count}}',
  'settings.provider.geminiOutputTokens': 'خروجی: {{count}}',
  'settings.provider.geminiModelIdLabel': 'شناسه مدل',
  'settings.provider.geminiStreamingBadge': 'جریان زنده (SSE)',

  // Normalized API Error Localization
  'errors.database_unavailable':
    'پایگاه داده PostgreSQL در حال حاضر متصل یا در دسترس نیست.',
  'errors.database_schema_missing':
    'جدول‌های پایگاه داده مقداردهی اولیه نشده‌اند. مایگریشن‌ها را اجرا کرده و دوباره تلاش کنید.',
  'errors.encryption_key_missing':
    'کلید رمزنگاری سرور (OIS_ENCRYPTION_KEY) تنظیم نشده است. برای ذخیره امن کلیدهای API، این متغیر را در سرور تنظیم کنید.',
  'errors.encryption_key_invalid':
    'کلید رمزنگاری سرور (OIS_ENCRYPTION_KEY) نامعتبر است. یک کلید ۳۲ بایتی معتبر در سرور تنظیم کنید.',
  'errors.encryption_key_mismatch':
    'کلید API ذخیره‌شده با کلید رمزنگاری فعلی سرور قابل رمزگشایی نیست.',
  'errors.decryption_failed':
    'رمزگشایی اعتبارنامه ذخیره‌شده ناموفق بود. مقدار OIS_ENCRYPTION_KEY را بررسی یا کلید را دوباره ذخیره کنید.',
  'errors.configuration_error':
    'ارائه‌دهنده انتخاب‌شده به‌درستی پیکربندی نشده یا غیرفعال است. بخش ارائه‌دهندگان هوش مصنوعی را در تنظیمات بررسی کنید.',
  'errors.api_key_missing':
    'کلید API تنظیم نشده است. پیش از ادامه، کلید API ارائه‌دهنده را ذخیره کنید.',
  'errors.authentication_error':
    'احراز هویت با ارائه‌دهنده هوش مصنوعی ناموفق بود. کلید API تنظیم‌شده را بررسی کنید.',
  'errors.permission_denied':
    'دسترسی توسط ارائه‌دهنده هوش مصنوعی رد شد. مجوزهای API و پروژه را بررسی کنید.',
  'errors.model_not_found':
    'مدل انتخاب‌شده یافت نشد یا برای این کلید API در دسترس نیست.',
  'errors.model_not_supported':
    'مدل انتخاب‌شده از تولید متن و جریان زنده پشتیبانی نمی‌کند.',
  'errors.rate_limited':
    'محدودیت نرخ درخواست ارائه‌دهنده تکمیل شده است. لطفاً کمی بعد دوباره تلاش کنید.',
  'errors.quota_exceeded':
    'سهمیه مصرفی ارائه‌دهنده هوش مصنوعی به پایان رسیده است. وضعیت حساب و سهمیه را بررسی کنید.',
  'errors.timeout': 'زمان انتظار پاسخ از ارائه‌دهنده هوش مصنوعی به پایان رسید.',
  'errors.aborted': 'تولید پاسخ توسط کاربر متوقف شد.',
  'errors.provider_unavailable':
    'امکان برقراری ارتباط با سرویس ارائه‌دهنده هوش مصنوعی وجود ندارد.',
  'errors.provider_disabled':
    'این ارائه‌دهنده در تنظیمات غیرفعال است.',
  'errors.provider_error':
    'ارائه‌دهنده هوش مصنوعی با خطای غیرمنتظره‌ای مواجه شد.',
  'errors.stream_in_progress':
    'در حال حاضر پاسخ دیگری برای این گفت‌وگو در حال دریافت است.',
  'errors.invalid_request':
    'درخواست ارسال‌شده دارای مقادیر نامعتبر یا ناقص است.',
  'errors.not_found': 'مورد درخواستی یافت نشد.',
  'errors.invalid_state': 'این عملیات در وضعیت فعلی مجاز نیست.',
  'errors.validation_failed':
    'هدف کسب‌وکار دارای نواقص مسدودکننده یا ناسازگاری‌هایی است که پیش از تایید باید برطرف شوند.',
  'errors.goal_not_validated':
    'پیش از آماده‌سازی خروجی مرحله M4، یک هدف کسب‌وکار تاییدشده مورد نیاز است.',

  // Discovery Desktop App
  'apps.discovery.title': 'اکتشاف و هدف',
  'apps.discovery.subtitle': 'تحلیل ساختاریافته و هدف کسب‌وکار',
  'apps.discovery.description':
    'تبدیل ایده‌ها و مسائل کسب‌وکار به اهداف کسب‌وکار ساختاریافته، اعتبارسنجی‌شده و نسخه‌بندی‌شده آماده برای مرحله مشاوره و طرح کلان.',
  'apps.discovery.category': 'استراتژی',

  'discovery.projectsHeading': 'پروژه‌های اکتشاف',
  'discovery.newProject': 'پروژه جدید',
  'discovery.createProjectHeading': 'شروع پروژه اکتشاف جدید',
  'discovery.projectTitleLabel': 'عنوان پروژه',
  'discovery.projectTitlePlaceholder': 'مثال: نوسازی پاسخگویی پشتیبانی و SLA',
  'discovery.projectSummaryLabel': 'خلاصه زمینه (اختیاری)',
  'discovery.projectSummaryPlaceholder': 'توضیح کوتاه درباره زمینه سازمانی یا محدوده تیم',
  'discovery.initialIdeaLabel': 'ایده اولیه یا بیان مسئله (اختیاری)',
  'discovery.initialIdeaPlaceholder': 'گلوگاه اصلی یا فرصتی که می‌خواهید بررسی کنید را بنویسید',
  'discovery.createProjectSubmit': 'ایجاد پروژه',
  'discovery.cancel': 'انصراف',
  'discovery.filterActive': 'فعال',
  'discovery.filterArchived': 'بایگانی‌شده',
  'discovery.searchProjects': 'جست‌وجوی پروژه‌ها…',
  'discovery.noProjectsTitle': 'هنوز پروژه اکتشافی ثبت نشده است',
  'discovery.noProjectsBody':
    'یک پروژه اکتشاف بسازید تا زمینه کسب‌وکار، ذی‌نفعان، معیارهای سنجش و یک هدف کسب‌وکار اعتبارسنجی‌شده را تعریف کنید.',
  'discovery.noArchivedProjects': 'پروژه بایگانی‌شده‌ای وجود ندارد.',
  'discovery.dbUnavailableTitle': 'نیاز به اتصال پایگاه داده PostgreSQL',
  'discovery.dbUnavailableBody':
    'برای ذخیره پایدار پروژه‌های اکتشاف، اهداف کسب‌وکار، نسخه‌ها و گزارش‌های اعتبارسنجی، پایگاه داده PostgreSQL (DATABASE_URL) را متصل کنید.',
  'discovery.retryConnection': 'تلاش مجدد اتصال',
  'discovery.loadingWorkspace': 'در حال بارگذاری فضای کاری اکتشاف…',
  'discovery.loadingProject': 'در حال بارگذاری پروژه…',
  'discovery.projectsToggle': 'پروژه‌ها',
  'discovery.assistToggle': 'هوش ارشد',
  'discovery.archiveProject': 'بایگانی',
  'discovery.restoreProject': 'بازیابی',
  'discovery.deleteProject': 'حذف',
  'discovery.confirmDeleteProject': 'تایید حذف',
  'discovery.archivedNotice': 'این پروژه بایگانی شده و فقط‌خواندنی است. برای ویرایش آن را بازیابی کنید.',
  'discovery.progressSummary': '{{completed}} از {{total}} بخش تکمیل شده',
  'discovery.versionLabel': 'نسخه {{version}}',
  'discovery.saveDraft': 'ذخیره پیش‌نویس',
  'discovery.saving': 'در حال ذخیره…',
  'discovery.savedIndicator': 'ذخیره‌شده',
  'discovery.unsavedIndicator': 'تغییرات ذخیره‌نشده',
  'discovery.validatedEditNotice':
    'ویرایش هدف تاییدشده، پیش‌نویس نسخه {{nextVersion}} را ایجاد می‌کند و نسخه‌های تاییدشده قبلی حفظ می‌شوند.',

  // Discovery Statuses & Priority
  'discovery.status.draft': 'پیش‌نویس',
  'discovery.status.in_review': 'در حال بازبینی',
  'discovery.status.validated': 'تاییدشده',
  'discovery.status.archived': 'بایگانی‌شده',
  'discovery.status.active': 'فعال',
  'discovery.priority.critical': 'بحرانی',
  'discovery.priority.high': 'بالا',
  'discovery.priority.medium': 'متوسط',
  'discovery.priority.low': 'پایین',
  'discovery.level.high': 'بالا',
  'discovery.level.medium': 'متوسط',
  'discovery.level.low': 'پایین',

  // Certainty & Origin Labels
  'discovery.certainty.confirmed_fact': 'واقعیت تاییدشده',
  'discovery.certainty.assumption': 'فرضیه',
  'discovery.certainty.ai_suggestion': 'پیشنهاد هوش مصنوعی',
  'discovery.origin.user': 'ثبت‌شده توسط کاربر',
  'discovery.origin.ai_suggested': 'پیشنهاد هوش مصنوعی',
  'discovery.origin.ai_accepted': 'پیشنهاد تاییدشده توسط کاربر',

  // Stages (Progressive Disclosure)
  'discovery.stage.overview': 'نمای کلی و زمینه',
  'discovery.stage.problem': 'مسئله و دستاوردها',
  'discovery.stage.stakeholders': 'ذی‌نفعان',
  'discovery.stage.metrics': 'معیارها و محدودیت‌ها',
  'discovery.stage.risks': 'فرضیات و ریسک‌ها',
  'discovery.stage.validation': 'اعتبارسنجی و تایید',
  'discovery.stage.versions': 'تاریخچه نسخه‌ها',

  // Stage 1 & 2 Fields
  'discovery.field.goalTitle': 'عنوان هدف کسب‌وکار',
  'discovery.field.goalTitlePlaceholder': 'بیان شفاف هدف سازمانی',
  'discovery.field.priority': 'اولویت',
  'discovery.field.businessContext': 'زمینه کسب‌وکار',
  'discovery.field.businessContextPlaceholder':
    'محدوده سازمانی، محرک‌های تجاری و شرایط عملیاتی…',
  'discovery.field.currentState': 'وضعیت فعلی (خط مبنا)',
  'discovery.field.currentStatePlaceholder':
    'روال کار امروز، ابزارهای فعلی، تیم‌ها یا نقاط ضعف موجود…',
  'discovery.field.problemStatement': 'بیان مسئله / فرصت',
  'discovery.field.problemStatementPlaceholder':
    'ریشه مسئله، گلوگاه عملیاتی یا فرصت استراتژیک…',
  'discovery.field.desiredFutureState': 'وضعیت مطلوب آینده',
  'discovery.field.desiredFutureStatePlaceholder':
    'شرایط عملیاتی هدف پس از تحقق این هدف کسب‌وکار…',
  'discovery.field.businessValue': 'ارزش کسب‌وکار و اثرگذاری',
  'discovery.field.businessValuePlaceholder':
    'دلیل اهمیت سرمایه‌گذاری: کاهش هزینه، سرعت، کیفیت، کاهش ریسک یا رشد…',

  // Outcomes & Constraints
  'discovery.outcomesHeading': 'نتایج مورد انتظار',
  'discovery.outcomeTitlePlaceholder': 'عنوان نتیجه مورد انتظار',
  'discovery.outcomeDescPlaceholder': 'تغییر قابل سنجش یا قابلیت ایجادشده',
  'discovery.addOutcome': 'افزودن نتیجه',
  'discovery.noOutcomes': 'هنوز نتیجه ساختاریافته‌ای اضافه نشده است.',
  'discovery.constraintsHeading': 'محدودیت‌ها',
  'discovery.constraintCategory.budget': 'بودجه',
  'discovery.constraintCategory.timeline': 'زمان‌بندی',
  'discovery.constraintCategory.technical': 'فنی',
  'discovery.constraintCategory.regulatory': 'قانونی و انطباق',
  'discovery.constraintCategory.operational': 'عملیاتی',
  'discovery.constraintCategory.other': 'سایر',
  'discovery.constraintDescPlaceholder': 'محدودیت بودجه، زمان، قوانین یا مرزهای فنی را بنویسید…',
  'discovery.addConstraint': 'افزودن محدودیت',
  'discovery.noConstraints': 'هنوز محدودیتی ثبت نشده است.',

  // Stakeholders
  'discovery.stakeholdersHeading': 'ذی‌نفعان',
  'discovery.stakeholderName': 'نام / گروه',
  'discovery.stakeholderRole': 'نقش / اختیار تصمیم‌گیری',
  'discovery.stakeholderInfluence': 'میزان نفوذ',
  'discovery.stakeholderInterest': 'میزان علاقه',
  'discovery.stakeholderNeeds': 'نیازهای کلیدی',
  'discovery.stakeholderConcerns': 'دغدغه‌ها و ریسک‌ها',
  'discovery.addStakeholder': 'افزودن ذی‌نفع',
  'discovery.noStakeholders': 'هنوز ذی‌نفعی ثبت نشده است. حامیان تصمیم و مالکان عملیاتی را اضافه کنید.',

  // Success Metrics
  'discovery.metricsHeading': 'معیارهای قابل سنجش موفقیت',
  'discovery.metricName': 'نام معیار / KPI',
  'discovery.metricBaseline': 'مقدار فعلی (مبنا)',
  'discovery.metricTarget': 'مقدار هدف',
  'discovery.metricUnit': 'واحد',
  'discovery.metricTimeframe': 'بازه زمانی',
  'discovery.metricMethod': 'روش اندازه‌گیری',
  'discovery.addMetric': 'افزودن معیار',
  'discovery.noMetrics': 'هنوز معیار قابل سنجشی ثبت نشده است.',

  // Assumptions, Risks & Dependencies
  'discovery.assumptionsHeading': 'فرضیات',
  'discovery.assumptionStatement': 'بیان فرضیه',
  'discovery.assumptionCategory': 'دسته‌بندی',
  'discovery.assumptionImpact': 'اثر در صورت نادرستی',
  'discovery.assumptionValidated': 'راستی‌آزمایی‌شده',
  'discovery.assumptionUnvalidated': 'راستی‌آزمایی‌نشده',
  'discovery.addAssumption': 'افزودن فرضیه',
  'discovery.noAssumptions': 'هنوز فرضیه صریحی ثبت نشده است.',
  'discovery.risksHeading': 'ریسک‌ها و وابستگی‌ها',
  'discovery.riskKind.risk': 'ریسک',
  'discovery.riskKind.dependency': 'وابستگی',
  'discovery.riskTitle': 'عنوان',
  'discovery.riskDescription': 'شرح',
  'discovery.riskSeverity': 'شدت',
  'discovery.riskLikelihood': 'احتمال',
  'discovery.riskMitigation': 'برنامه کاهش ریسک / جایگزین',
  'discovery.riskDependencyOwner': 'مالک وابستگی',
  'discovery.addRisk': 'افزودن ریسک یا وابستگی',
  'discovery.noRisks': 'هنوز ریسک یا وابستگی بیرونی ثبت نشده است.',

  // Validation & Approval
  'discovery.validationHeading': 'اعتبارسنجی هدف کسب‌وکار',
  'discovery.runValidation': 'اجرای اعتبارسنجی',
  'discovery.validating': 'در حال اعتبارسنجی…',
  'discovery.validationAiToggle': 'شامل بازبینی تحلیلی هوش ارشد باشد',
  'discovery.validationStatus.incomplete': 'ناقص — دارای نواقص مسدودکننده',
  'discovery.validationStatus.needs_attention': 'نیازمند بررسی بیشتر',
  'discovery.validationStatus.ready_for_approval': 'آماده تایید انسانی',
  'discovery.validationStatus.validated': 'اعتبارسنجی و تایید شده',
  'discovery.validationChecksSummary': '{{passed}} از {{total}} معیار برآورده شده',
  'discovery.missingInfoHeading': 'اطلاعات ناقص',
  'discovery.conflictsHeading': 'موارد متناقض یا تاییدنشده',
  'discovery.improvementsHeading': 'پیشنهادهای بهبود',
  'discovery.unresolvedQuestionsHeading': 'پرسش‌های بی‌پاسخ',
  'discovery.noValidationYet':
    'برای بررسی شفافیت مسئله، سنجش‌پذیری، پوشش ذی‌نفعان، فرضیات، ریسک‌ها و سازگاری درونی، اعتبارسنجی را اجرا کنید.',
  'discovery.previewHeading': 'خلاصه هدف کسب‌وکار و آمادگی M4',
  'discovery.approvalNotesLabel': 'یادداشت تایید (اختیاری)',
  'discovery.approvalNotesPlaceholder': 'توضیح تاییدکننده را برای تاریخچه نسخه ثبت کنید…',
  'discovery.approvedByLabel': 'نام تاییدکننده (اختیاری)',
  'discovery.approvedByPlaceholder': 'مثال: مدیر عملیات',
  'discovery.approveButton': 'تایید نهایی هدف کسب‌وکار',
  'discovery.approving': 'در حال تایید…',
  'discovery.approvedBanner': 'هدف کسب‌وکار نسخه {{version}} در تاریخ {{date}} تایید و قفل شد و برای مرحله مشاوره و طرح کلان (M4) آماده است.',
  'discovery.m4HandoffHeading': 'خروجی استاندارد مرحله M4 (مشاوره و طرح کلان)',
  'discovery.m4HandoffReady': 'قرارداد داده تاییدشده برای مصرف در مرحله M4 آماده است.',
  'discovery.m4HandoffNotReady': 'برای فعال‌سازی خروجی مرحله M4، ابتدا هدف کسب‌وکار را اعتبارسنجی و تایید کنید.',
  'discovery.inspectHandoff': 'مشاهده ساختار خروجی M4',
  'discovery.hideHandoff': 'بستن ساختار خروجی',

  // Versions
  'discovery.versionsHeading': 'تاریخچه نسخه‌های هدف کسب‌وکار',
  'discovery.noVersions': 'هنوز نسخه تاییدشده‌ای ثبت نشده است. تایید هدف کسب‌وکار یک نسخه تغییرناپذیر ذخیره می‌کند.',
  'discovery.versionApprovedAt': 'تاییدشده در {{date}}',

  // Chief AI Discovery Companion
  'discovery.assistHeading': 'همکار اکتشاف هوش ارشد',
  'discovery.assistSubtitle': 'تحلیل زمینه‌مند و استخراج ساختاریافته',
  'discovery.assistQuickClarify': 'رفع ابهام‌ها',
  'discovery.assistQuickMetrics': 'پیشنهاد معیار',
  'discovery.assistQuickStakeholders': 'بررسی ذی‌نفعان',
  'discovery.assistQuickConflicts': 'یافتن تناقض‌ها',
  'discovery.assistPromptClarify': 'پروژه اکتشاف فعلی من را بررسی کن و مهم‌ترین پرسش‌های شفاف‌ساز برای تکمیل بخش‌های ناقص هدف کسب‌وکار را بپرس.',
  'discovery.assistPromptMetrics': 'بر اساس بیان مسئله و نتایج مورد انتظار فعلی، معیارهای کلیدی عملکرد (با واحد، خط مبنا و بازه زمانی) پیشنهاد بده.',
  'discovery.assistPromptStakeholders': 'ذی‌نفعان احتمالی، حامیان تصمیم و محدودیت‌های عملیاتی مرتبط با این هدف کسب‌وکار را پیشنهاد بده.',
  'discovery.assistPromptConflicts': 'هدف، محدودیت‌ها، ریسک‌ها و فرضیات فعلی را برای یافتن تناقض‌های احتمالی یا فرضیات بررسی‌نشده تحلیل کن.',
  'discovery.assistPlaceholder': 'درباره اهداف، گلوگاه‌ها یا محدودیت‌ها با هوش ارشد گفت‌وگو کنید…',
  'discovery.assistSend': 'ارسال',
  'discovery.assistStop': 'توقف',
  'discovery.extractSuggestions': 'استخراج پیشنهادها',
  'discovery.extracting': 'در حال استخراج…',
  'discovery.suggestionsHeading': 'پیشنهادهای در انتظار بررسی ({{count}})',
  'discovery.suggestionsEmpty': 'پیشنهاد در انتظاری وجود ندارد. با هوش ارشد گفت‌وگو کنید یا دکمه «استخراج پیشنهادها» را بزنید.',
  'discovery.acceptAsFact': 'پذیرش به‌عنوان واقعیت',
  'discovery.acceptAsAssumption': 'پذیرش به‌عنوان فرضیه',
  'discovery.dismissSuggestion': 'رد کردن',
  'discovery.editSuggestionValue': 'ویرایش پیش از پذیرش',
  'discovery.removeItem': 'حذف',
  'discovery.saveItem': 'ذخیره',
};
