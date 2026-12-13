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
  'errors.authentication_error':
    'احراز هویت با ارائه‌دهنده هوش مصنوعی ناموفق بود. کلید API تنظیم‌شده را بررسی کنید.',
  'errors.rate_limited':
    'محدودیت نرخ درخواست ارائه‌دهنده تکمیل شده است. لطفاً کمی بعد دوباره تلاش کنید.',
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
};
