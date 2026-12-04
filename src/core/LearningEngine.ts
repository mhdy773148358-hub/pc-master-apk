import {
  BootState,
  DesktopState,
  HardwarePartId,
  HardwareState,
  InstalledAppRecord,
  Language,
  SimulationFlags,
  VFSNode,
  CurriculumLevel,
  QuizQuestion,
} from '../types/simulation';
import { ROOT_IDS } from './FileSystemEngine';

export const HARDWARE_PART_EXPLANATIONS: Record<
  HardwarePartId,
  { nameAr: string; nameEn: string; descAr: string; descEn: string }
> = {
  screen: {
    nameAr: 'شاشة اللابتوب',
    nameEn: 'Laptop Display',
    descAr: 'تعرض شاشة الإقلاع BIOS، ونظام التشغيل PC MASTER OS، والنوافذ والبرامج التي تتفاعل معها.',
    descEn: 'Displays the BIOS startup screen, PC MASTER OS desktop, and every interactive window.',
  },
  power_button: {
    nameAr: 'زر التشغيل (Power Button)',
    nameEn: 'Power Button',
    descAr: 'يُستخدم لتشغيل اللابتوب عند توفر الطاقة (بطارية مشحونة أو شاحن موصول) أو إيقاف تشغيله.',
    descEn: 'Turns the laptop on when power is available (battery or charger) and initiates shutdown.',
  },
  charging_port: {
    nameAr: 'منفذ الشحن (DC Port)',
    nameEn: 'Charging Port',
    descAr: 'المنفذ المخصص لاستقبال قابس الشاحن الكهربائي لتزويد الجهاز بالطاقة وشحن البطارية.',
    descEn: 'Receives the power adapter plug to run the laptop and recharge the battery.',
  },
  charger: {
    nameAr: 'الشاحن والسلك الكهربائي',
    nameEn: 'AC Charger & Cable',
    descAr: 'يحوّل كهرباء الحائط إلى طاقة مناسبة للابتوب؛ اسحبه أو انقر لتوصيله بمنفذ الشحن.',
    descEn: 'Delivers power from the wall outlet; click or drag to plug it into the charging port.',
  },
  keyboard: {
    nameAr: 'لوحة المفاتيح (Keyboard)',
    nameEn: 'Keyboard',
    descAr: 'تسمح بكتابة النصوص بالعربية والإنجليزية وتنفيذ الاختصارات مثل Ctrl+C وCtrl+V وCtrl+Z.',
    descEn: 'Used to type Arabic/English text and trigger shortcuts like Ctrl+C, Ctrl+V, and Ctrl+Z.',
  },
  touchpad: {
    nameAr: 'لوحة اللمس (Touchpad)',
    nameEn: 'Touchpad',
    descAr: 'لوحة مدمجة لتحريك مؤشر الفأرة والنقر والسحب باليد دون الحاجة لفأرة خارجية.',
    descEn: 'Built-in pad to move the cursor, click, right-click, and drag without an external mouse.',
  },
  external_mouse: {
    nameAr: 'الفأرة الخارجية (External Mouse)',
    nameEn: 'External Mouse',
    descAr: 'فأرة لاسلكية/USB توفر تحكماً دقيقاً بالنقر الأيسر والأيمن والمزدوج وعجلة التمرير.',
    descEn: 'Provides precise left-click, double-click, right-click, drag, and scroll wheel control.',
  },
  usb_port: {
    nameAr: 'منافذ USB',
    nameEn: 'USB Ports',
    descAr: 'منافذ توصيل عالمية لوصل ذاكرة الفلاش USB أو الفأرة الخارجية باللابتوب.',
    descEn: 'Universal ports for connecting USB flash drives and external mice to the laptop.',
  },
  usb_drive: {
    nameAr: 'وحدة التخزين USB',
    nameEn: 'USB Flash Drive',
    descAr: 'ذاكرة محمولة لحفظ ونقل الملفات؛ عند توصيلها يظهر قرص جديد باسم USB Drive (E:).',
    descEn: 'Portable storage drive; plugging it in mounts USB Drive (E:) inside File Explorer.',
  },
  speakers: {
    nameAr: 'السماعات المدمجة',
    nameEn: 'Built-in Speakers',
    descAr: 'تُصدر أصوات التشغيل والتنبيهات والموسيقى والفيديو؛ يمكن تعديل صوتها من شريط المهام.',
    descEn: 'Outputs boot chimes, system alerts, and media audio controlled via the taskbar volume.',
  },
  battery: {
    nameAr: 'البطارية (Battery)',
    nameEn: 'Battery',
    descAr: 'تخزن الطاقة لتشغيل اللابتوب لاسلكياً؛ راقب نسبتها في شريط المهام وصل الشاحن عند انخفاضها.',
    descEn: 'Stores power for cordless operation; monitor charge level and plug in the charger when low.',
  },
};

export const CURRICULUM_LEVELS: CurriculumLevel[] = [
  {
    id: 1,
    titleAr: 'التعرف على الكمبيوتر',
    titleEn: 'Meet Your Laptop Hardware',
    subtitleAr: 'أجزاء اللابتوب والمنافذ والشاحن والبطارية',
    subtitleEn: 'Chassis parts, ports, charger, and battery',
    explanationAr:
      'قبل تشغيل الكمبيوتر، تعرّف على مكوناته الأساسية: الشاشة، زر التشغيل، منفذ الشحن، منافذ USB، لوحة المفاتيح، لوحة اللمس، والسماعات.',
    explanationEn:
      'Before turning on a laptop, learn its core physical parts: display, power button, charging port, USB ports, keyboard, touchpad, and speakers.',
    demoStepsAr: [
      'افتح وضع "عتاد 3D والمنافذ" لمشاهدة اللابتوب من جميع الزوايا.',
      'انقر على 4 أجزاء مختلفة على الأقل (مثل الشاشة، منفذ الشحن، منفذ USB، والبطارية أو زر التشغيل).',
    ],
    demoStepsEn: [
      'Switch to "3D Hardware & Ports" view to inspect the laptop from every angle.',
      'Click at least 4 distinct parts (such as Screen, Charging Port, USB Port, and Battery or Power Button).',
    ],
    missionTitleAr: 'افحص 4 مكونات من عتاد اللابتوب في المشهد ثلاثي الأبعاد',
    missionTitleEn: 'Inspect 4 hardware parts in the 3D Laptop Studio',
    missionHintAr: 'اختر "عتاد 3D والمنافذ" ثم انقر على أجزاء اللابتوب أو أزرار الملحقات لمعرفة وظيفة كل جزء.',
    missionHintEn: 'Select "3D Hardware & Ports" and click different parts of the 3D laptop to inspect them.',
    badgeNameAr: 'مستكشف العتاد',
    badgeNameEn: 'Hardware Explorer',
    quiz: [
      {
        id: 'q1_1',
        questionAr: 'ما وظيفة منفذ الشحن (DC Port) في اللابتوب؟',
        questionEn: 'What is the purpose of the laptop charging port?',
        optionsAr: [
          'توصيل الشاحن لتزويد البطارية بالطاقة',
          'تشغيل الفأرة اللاسلكية فقط',
          'طباعة المستندات',
        ],
        optionsEn: [
          'Connecting the AC charger to power and charge the battery',
          'Connecting an external mouse only',
          'Printing documents',
        ],
        correctIndex: 0,
      },
      {
        id: 'q1_2',
        questionAr: 'أي جزء يتيح تحريك المؤشر دون توصيل فأرة خارجية؟',
        questionEn: 'Which built-in part moves the cursor without an external mouse?',
        optionsAr: ['السماعات', 'لوحة اللمس (Touchpad)', 'منفذ الشحن'],
        optionsEn: ['Speakers', 'Touchpad', 'Charging Port'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 2,
    titleAr: 'التشغيل والإيقاف',
    titleEn: 'Powering On & Logging In',
    subtitleAr: 'التوصيل والتشغيل والإقلاع وتسجيل الدخول',
    subtitleEn: 'Plug charger, power on, boot sequence, and PIN login',
    explanationAr:
      'لتشغيل اللابتوب بأمان: وصّل الشاحن عند انخفاض البطارية، ثم اضغط زر التشغيل، وراقب شاشة BIOS وشعار النظام، ثم أدخل رمز PIN (000000).',
    explanationEn:
      'To boot safely: connect the charger when power is low, press the Power button, watch BIOS & OS boot, then enter PIN 000000.',
    demoStepsAr: [
      'وصّل الشاحن بمنفذ الشحن ليبدأ شحن البطارية.',
      'اضغط زر التشغيل لبدء الإقلاع (BIOS ← شعار النظام).',
      'أدخل الرمز التجريبي 000000 في شاشة القفل للوصول إلى سطح المكتب.',
    ],
    demoStepsEn: [
      'Connect the charger to the charging port.',
      'Press the Power button to start booting (BIOS -> OS Logo).',
      'Enter the training PIN 000000 on the lock screen to reach Desktop.',
    ],
    missionTitleAr: 'وصّل الشاحن وشغّل اللابتوب وسجّل الدخول برمز 000000',
    missionTitleEn: 'Connect charger, power on the laptop, and sign in with PIN 000000',
    missionHintAr: 'تأكد من توصيل الشاحن أولاً، ثم اضغط زر التشغيل وأدخل 000000 عند ظهور شاشة القفل.',
    missionHintEn: 'Plug in the charger first, press Power, and type 000000 at the lock screen.',
    badgeNameAr: 'مهندس الإقلاع',
    badgeNameEn: 'Boot Specialist',
    quiz: [
      {
        id: 'q2_1',
        questionAr: 'ماذا يحدث إذا ضغطت زر التشغيل والبطارية 0% والشاحن مفصول؟',
        questionEn: 'What happens if you press Power when battery is 0% and unplugged?',
        optionsAr: [
          'لا يعمل الجهاز حتى يتم توصيل الشاحن',
          'يدخل مباشرة إلى المتصفح',
          'يُفتح مجلد الصور',
        ],
        optionsEn: [
          'The laptop cannot power on until the charger is connected',
          'It opens the web browser directly',
          'It opens the Pictures folder',
        ],
        correctIndex: 0,
      },
      {
        id: 'q2_2',
        questionAr: 'ما رمز PIN التدريبي للدخول إلى نظام PC MASTER؟',
        questionEn: 'What is the training PIN for signing into PC MASTER OS?',
        optionsAr: ['123456', '000000', '999999'],
        optionsEn: ['123456', '000000', '999999'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 3,
    titleAr: 'تعلم الفأرة ولوحة المفاتيح',
    titleEn: 'Mouse & Keyboard Mastery',
    subtitleAr: 'النقر والكتابة والاختصارات والتحكم',
    subtitleEn: 'Clicks, right-click menu, shortcuts, and input',
    explanationAr:
      'الفأرة ولوحة المفاتيح هما أداتا التحكم الرئيسيتان: النقر الأيمن يفتح قائمة الخيارات، والاختصارات مثل Ctrl+C وCtrl+V وCtrl+Z توفّر الوقت.',
    explanationEn:
      'Mouse and keyboard drive every action: right-click reveals context options, while Ctrl+C, Ctrl+V, and Ctrl+Z speed up editing and file work.',
    demoStepsAr: [
      'انقر بالزر الأيمن على مساحة فارغة في سطح المكتب.',
      'استخدم لوحة المفاتيح (الحقيقية أو الافتراضية) لتنفيذ النسخ Ctrl+C واللصق Ctrl+V.',
    ],
    demoStepsEn: [
      'Right-click an empty area on the desktop to open the context menu.',
      'Use your physical or virtual keyboard to perform Copy (Ctrl+C) and Paste (Ctrl+V).',
    ],
    missionTitleAr: 'افتح قائمة النقر الأيمن واستخدم اختصاري النسخ واللصق (Ctrl+C وCtrl+V)',
    missionTitleEn: 'Open right-click context menu and use Ctrl+C + Ctrl+V',
    missionHintAr: 'انقر بالزر الأيمن على سطح المكتب أو داخل مستكشف الملفات، وجرّب الضغط على Ctrl+C ثم Ctrl+V.',
    missionHintEn: 'Right-click on the desktop and test pressing Ctrl+C followed by Ctrl+V inside File Explorer or Writer.',
    badgeNameAr: 'متقن الإدخال',
    badgeNameEn: 'Input Maestro',
    quiz: [
      {
        id: 'q3_1',
        questionAr: 'أي اختصار يُستخدم للنسخ في الكمبيوتر؟',
        questionEn: 'Which keyboard shortcut copies selected text or files?',
        optionsAr: ['Ctrl + V', 'Ctrl + C', 'Ctrl + Z'],
        optionsEn: ['Ctrl + V', 'Ctrl + C', 'Ctrl + Z'],
        correctIndex: 1,
      },
      {
        id: 'q3_2',
        questionAr: 'ماذا يفتح النقر بالزر الأيمن على سطح المكتب؟',
        questionEn: 'What does right-clicking on the desktop open?',
        optionsAr: ['قائمة السياق السريعة', 'إيقاف تشغيل الجهاز فوراً', 'مشغل الفيديو'],
        optionsEn: ['Context menu with quick actions', 'Immediate shutdown', 'Media player'],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 4,
    titleAr: 'التعامل مع سطح المكتب',
    titleEn: 'Navigating the Desktop',
    subtitleAr: 'النوافذ والقوائم وشريط المهام والإعدادات',
    subtitleEn: 'Windows, Start menu, Taskbar, and Settings',
    explanationAr:
      'يحتوي سطح المكتب على الأيقونات، وقائمة ابدأ لفتح البرامج، وشريط المهام للتبديل بين النوافذ، مع أزرار التصغير والتكبير والإغلاق في كل نافذة.',
    explanationEn:
      'The desktop hosts icons, the Start menu for launching apps, the Taskbar for switching windows, plus Minimize, Maximize, and Close buttons.',
    demoStepsAr: [
      'افتح قائمة ابدأ وشغّل تطبيق الإعدادات (Settings).',
      'جرّب تصغير النافذة (Minimize) ثم تكبيرها (Maximize).',
    ],
    demoStepsEn: [
      'Open the Start menu and launch Settings.',
      'Practice minimizing and maximizing a window.',
    ],
    missionTitleAr: 'افتح الإعدادات وجرّب تصغير نافذة وتكبير نافذة',
    missionTitleEn: 'Open Settings and test both Minimize and Maximize on a window',
    missionHintAr: 'اضغط على زر "ابدأ" في شريط المهام، افتح الإعدادات، ثم استخدم أزرار التصغير (—) والتكبير (□) أعلى النافذة.',
    missionHintEn: 'Click Start on the Taskbar, open Settings, then click the Minimize and Maximize buttons on the window bar.',
    badgeNameAr: 'منظم النوافذ',
    badgeNameEn: 'Window Navigator',
    quiz: [
      {
        id: 'q4_1',
        questionAr: 'أين تظهر البرامج المفتوحة والمصغّرة لسهولة الرجوع إليها؟',
        questionEn: 'Where do open and minimized windows appear for quick switching?',
        optionsAr: ['شريط المهام (Taskbar)', 'سلة المحذوفات', 'منفذ الشحن'],
        optionsEn: ['Taskbar', 'Recycle Bin', 'Charging Port'],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 5,
    titleAr: 'إدارة الملفات',
    titleEn: 'File & Folder Management',
    subtitleAr: 'المجلدات والنسخ والنقل والحذف والاستعادة والضغط',
    subtitleEn: 'Create folders, rename, delete, restore, and ZIP',
    explanationAr:
      'مستكشف الملفات يرتّب ملفاتك في مجلدات (المستندات، الصور، التنزيلات). يمكنك إنشاء مجلد، إعادة تسميته، حذفه إلى السلة، استعادته، أو ضغطه بصيغة .zip.',
    explanationEn:
      'File Explorer organizes your data into Documents, Pictures, and Downloads. Create folders, rename, delete to Recycle Bin, restore, or compress to .zip.',
    demoStepsAr: [
      'افتح مستكشف الملفات وأنشئ مجلداً جديداً.',
      'أعد تسمية عنصر واضغطه كملف .zip أو احذف ملفاً ثم استعده من سلة المحذوفات.',
    ],
    demoStepsEn: [
      'Open File Explorer and create a new folder.',
      'Rename an item and compress it into a .zip archive (or delete and restore from Recycle Bin).',
    ],
    missionTitleAr: 'أنشئ مجلداً، أعد تسميته، وأنشئ ملفاً مضغوطاً (.zip) في مستكشف الملفات',
    missionTitleEn: 'Create a folder, rename an item, and compress a .zip archive',
    missionHintAr: 'افتح "مستكشف الملفات" ← اضغط "مجلد جديد"، ثم حدد عنصراً واضغط "إعادة تسمية" ثم "ضغط ZIP".',
    missionHintEn: 'Open File Explorer -> click New Folder, then select an item and click Rename and Compress ZIP.',
    badgeNameAr: 'أمين الملفات',
    badgeNameEn: 'File Architect',
    quiz: [
      {
        id: 'q5_1',
        questionAr: 'أين تذهب الملفات عند حذفها لأول مرة في مستكشف الملفات؟',
        questionEn: 'Where do files go when first deleted in File Explorer?',
        optionsAr: ['تُمسح للأبد فوراً', 'تنتقل إلى سلة المحذوفات ويمكن استعادتها', 'تنتقل إلى المتصفح'],
        optionsEn: [
          'Erased permanently immediately',
          'Moved to Recycle Bin where they can be restored',
          'Moved to the Web Browser',
        ],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 6,
    titleAr: 'الإنترنت والمتصفح',
    titleEn: 'Internet & Web Browser',
    subtitleAr: 'البحث والتصفح والتنزيل وإدارة الصفحات',
    subtitleEn: 'Search, tabs, navigation, and downloading files',
    explanationAr:
      'متصفح الإنترنت يتيح لك زيارة المواقع عبر شريط العنوان، فتح عدة تبويبات في وقت واحد، تنزيل الملفات إلى مجلد Downloads، ومراجعة سجل التصفح.',
    explanationEn:
      'The Web Browser lets you visit addresses, open multiple tabs side-by-side, download files to Downloads, and manage browsing history.',
    demoStepsAr: [
      'افتح المتصفح وأنشئ علامة تبويب جديدة (+).',
      'انتقل إلى مركز التنزيلات (downloads.pcmaster) ونزّل ملفاً إلى جهازك.',
    ],
    demoStepsEn: [
      'Open the Web Browser and open a new tab (+).',
      'Visit downloads.pcmaster and download a training file.',
    ],
    missionTitleAr: 'افتح تبويباً جديداً في المتصفح ونزّل ملفاً من مركز التنزيلات',
    missionTitleEn: 'Open a new browser tab and download a file',
    missionHintAr: 'افتح المتصفح من سطح المكتب، اضغط (+) لفتح تبويب جديد، ثم اختر "مركز التنزيلات" واضغط على أي زر تنزيل.',
    missionHintEn: 'Open the Browser, click (+) for a new tab, open Training Downloads Center, and download any file.',
    badgeNameAr: 'ملاح الويب',
    badgeNameEn: 'Web Navigator',
    quiz: [
      {
        id: 'q6_1',
        questionAr: 'في أي مجلد تُحفظ الملفات التي تنزلها من المتصفح عادةً؟',
        questionEn: 'In which folder are files downloaded from the browser saved by default?',
        optionsAr: ['مجلد التنزيلات (Downloads)', 'سلة المحذوفات', 'مجلد الصور فقط'],
        optionsEn: ['Downloads folder', 'Recycle Bin', 'Pictures only'],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 7,
    titleAr: 'البرامج والتثبيت',
    titleEn: 'App Store & Software Setup',
    subtitleAr: 'تنزيل البرامج وتثبيتها وتشغيلها وإزالتها',
    subtitleEn: 'Download, install, launch, update, and uninstall apps',
    explanationAr:
      'لتثبيت برامج جديدة بأمان، افتح متجر البرامج (App Store)، ابحث عن البرنامج المطلوب، ثبّته، ثم شغّله من المتجر أو قائمة ابدأ.',
    explanationEn:
      'To safely add software, open the App Store, search for an app, install it, then launch, update, or uninstall it cleanly.',
    demoStepsAr: [
      'افتح متجر البرامج (App Store) من سطح المكتب أو قائمة ابدأ.',
      'ثبّت أحد البرامج (مثل الحاسبة الذكية أو درع الحماية) ثم شغّله.',
    ],
    demoStepsEn: [
      'Open the App Store from Desktop or Start Menu.',
      'Install any virtual app (e.g., Calculator Pro or Security Shield) and launch it.',
    ],
    missionTitleAr: 'ثبّت برنامجاً جديداً من متجر البرامج ثم قم بتشغيله',
    missionTitleEn: 'Install an app from the App Store and launch it',
    missionHintAr: 'افتح "متجر البرامج"، اضغط "تثبيت" على أي برنامج، وبعد اكتمال التثبيت اضغط "تشغيل".',
    missionHintEn: 'Open App Store, click Install on any app, then click Launch once installed.',
    badgeNameAr: 'مثبت التطبيقات',
    badgeNameEn: 'Software Builder',
    quiz: [
      {
        id: 'q7_1',
        questionAr: 'ما المكان الصحيح لتنزيل وتثبيت البرامج الجديدة في PC MASTER؟',
        questionEn: 'Where should you go to install new programs in PC MASTER?',
        optionsAr: ['مجلد الصور', 'متجر البرامج (App Store)', 'سلة المحذوفات'],
        optionsEn: ['Pictures folder', 'App Store', 'Recycle Bin'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 8,
    titleAr: 'الكتابة والمستندات',
    titleEn: 'Writing & Documents',
    subtitleAr: 'إنشاء المستندات وتنسيقها وحفظها وطباعتها',
    subtitleEn: 'Create, format, insert tables/images, save, and print',
    explanationAr:
      'يتيح لك برنامج الكتابة تحرير النصوص بالعربية والإنجليزية، تنسيق الخط (عريض، مائل، محاذاة)، إدراج الجداول والصور، وحفظ المستند في مجلد المستندات.',
    explanationEn:
      'Document Writer lets you compose bilingual text, apply formatting, insert tables and images from Pictures, save to Documents, and print.',
    demoStepsAr: [
      'افتح برنامج الكتابة واكتب نصاً مع تنسيق أو جدول أو صورة.',
      'اضغط "حفظ في المستندات" لحفظ ملفك باسم مخصص.',
    ],
    demoStepsEn: [
      'Open Document Writer and write formatted text (optionally add a table or image).',
      'Click Save to save your document into the Documents folder.',
    ],
    missionTitleAr: 'اكتب مستنداً في برنامج الكتابة واحفظه في مجلد المستندات',
    missionTitleEn: 'Write a document in Document Writer and save it to Documents',
    missionHintAr: 'افتح "برنامج الكتابة"، اكتب عنواناً أو فقرة، ثم اضغط زر "حفظ" في الشريط العلوي للمستند.',
    missionHintEn: 'Open Document Writer, write some content, and click the Save button in its toolbar.',
    badgeNameAr: 'محرر المستندات',
    badgeNameEn: 'Document Author',
    quiz: [
      {
        id: 'q8_1',
        questionAr: 'ما الفائدة من حفظ المستند قبل إغلاق برنامج الكتابة؟',
        questionEn: 'Why is saving your document before closing important?',
        optionsAr: [
          'الاحتفاظ بما كتبته في مجلد المستندات للرجوع إليه لاحقاً',
          'زيادة شحن البطارية',
          'فصل شبكة الواي فاي',
        ],
        optionsEn: [
          'Keeps your work stored safely in Documents for future access',
          'Recharges the laptop battery',
          'Disconnects Wi-Fi',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 9,
    titleAr: 'الوسائط والألعاب',
    titleEn: 'Media & Educational Games',
    subtitleAr: 'تشغيل الفيديو والصوت والتفاعل مع الألعاب التعليمية',
    subtitleEn: 'Play video/audio and complete an educational game round',
    explanationAr:
      'تعلّم التحكم بمشغل الوسائط (تشغيل، إيقاف مؤقت، الصوت، ملء الشاشة) وطوّر سرعتك ودقتك عبر الألعاب التعليمية في الكتابة والفأرة.',
    explanationEn:
      'Master Media Player controls (play, pause, volume, fullscreen) and sharpen keyboard & mouse precision using the built-in Educational Games.',
    demoStepsAr: [
      'افتح مشغل الوسائط وشغّل مقطع فيديو أو صوت.',
      'افتح الألعاب التعليمية وأكمل جولة واحدة على الأقل.',
    ],
    demoStepsEn: [
      'Open Media Player and play a video or audio track.',
      'Open Educational Games and finish at least one game round.',
    ],
    missionTitleAr: 'شغّل ملفاً في مشغل الوسائط وأكمل جولة في الألعاب التعليمية',
    missionTitleEn: 'Play a track in Media Player and finish an Educational Game round',
    missionHintAr: 'افتح "مشغل الوسائط" واضغط تشغيل (Play)، ثم افتح "الألعاب التعليمية" وأنهِ جولة من أي لعبة.',
    missionHintEn: 'Open Media Player and press Play, then open Educational Games and complete any round.',
    badgeNameAr: 'نجم الوسائط والمهارات',
    badgeNameEn: 'Media & Arcade Pro',
    quiz: [
      {
        id: 'q9_1',
        questionAr: 'أي زر في مشغل الوسائط يوسّع الفيديو ليملأ المساحة كاملة؟',
        questionEn: 'Which Media Player control expands video to fill the screen?',
        optionsAr: ['ملء الشاشة (Fullscreen)', 'كتم الصوت', 'إعادة التسمية'],
        optionsEn: ['Fullscreen', 'Mute', 'Rename'],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 10,
    titleAr: 'المهارات المتقدمة',
    titleEn: 'Advanced Care & Peripherals',
    subtitleAr: 'إدارة الإعدادات والصيانة والأمان ووحدة USB',
    subtitleEn: 'Settings, maintenance scan, Wi-Fi, and USB storage',
    explanationAr:
      'المستخدم المحترف يدير الشبكة (Wi-Fi)، ويوصل وحدة التخزين USB بأمان، وينفذ فحص الصيانة والأمان في الإعدادات، ويغلق الجهاز من قائمة ابدأ.',
    explanationEn:
      'A confident PC user manages Wi-Fi, connects a USB flash drive safely, runs Maintenance & Security scans in Settings, and shuts down cleanly.',
    demoStepsAr: [
      'وصّل ذاكرة USB من عتاد اللابتوب (أو شريط الأجهزة) وتحقق من ظهور USB Drive (E:).',
      'افتح الإعدادات ← الصيانة والأمان ونفّذ فحص النظام.',
    ],
    demoStepsEn: [
      'Plug in the USB Flash Drive and verify USB Drive (E:) mounts in File Explorer.',
      'Open Settings -> Security & Maintenance and run a system scan.',
    ],
    missionTitleAr: 'وصّل ذاكرة USB ونفّذ فحص الأمان والصيانة في الإعدادات',
    missionTitleEn: 'Connect USB Drive and run the Security & Maintenance scan in Settings',
    missionHintAr: 'وصّل USB من شريط الملحقات أو مشهد 3D، ثم افتح الإعدادات واختر تبويب "الصيانة والأمان" واضغط "بدء الفحص".',
    missionHintEn: 'Connect the USB drive from hardware controls, then open Settings -> Maintenance & Security -> Run Scan.',
    badgeNameAr: 'خبير PC MASTER',
    badgeNameEn: 'PC MASTER Graduate',
    quiz: [
      {
        id: 'q10_1',
        questionAr: 'ما الطريقة الآمنة لإيقاف تشغيل اللابتوب بعد إنهاء العمل؟',
        questionEn: 'What is the safest way to shut down a laptop after saving your work?',
        optionsAr: [
          'فتح قائمة ابدأ ← اختيار الطاقة ← إيقاف التشغيل',
          'نزع البطارية أو سلك الشاحن فجأة فقط',
          'إطفاء شاشة المتصفح فقط',
        ],
        optionsEn: [
          'Start Menu -> Power -> Shut Down',
          'Pulling power cables suddenly while apps run',
          'Closing the browser only',
        ],
        correctIndex: 0,
      },
    ],
  },
];

export const FINAL_EXAM_QUESTIONS: QuizQuestion[] = [
  {
    id: 'exam_1',
    questionAr: 'إذا كان شحن البطارية 0% والشاحن غير موصول، ما أول خطوة لتشغيل اللابتوب؟',
    questionEn: 'If battery is 0% and unplugged, what is the first step to start the laptop?',
    optionsAr: [
      'توصيل الشاحن بمنفذ الشحن ثم الضغط على زر التشغيل',
      'النقر بالزر الأيمن على الشاشة المطفأة',
      'توصيل ذاكرة USB أولاً',
    ],
    optionsEn: [
      'Plug the charger into the charging port, then press Power',
      'Right-click the dark screen',
      'Insert a USB flash drive first',
    ],
    correctIndex: 0,
  },
  {
    id: 'exam_2',
    questionAr: 'أي اختصار يُستخدم للتراجع عن آخر خطوة في التحرير؟',
    questionEn: 'Which shortcut undoes your most recent action?',
    optionsAr: ['Ctrl + C', 'Ctrl + Z', 'Ctrl + V'],
    optionsEn: ['Ctrl + C', 'Ctrl + Z', 'Ctrl + V'],
    correctIndex: 1,
  },
  {
    id: 'exam_3',
    questionAr: 'لنسخ ملف من المستندات إلى وحدة تخزين خارجية، ما الخطوة الصحيحة؟',
    questionEn: 'To copy a file from Documents to an external drive, what do you do?',
    optionsAr: [
      'وصّل USB، انسخ الملف، افتح USB Drive (E:) ثم الصق',
      'احذف الملف إلى سلة المحذوفات',
      'أغلق قائمة ابدأ',
    ],
    optionsEn: [
      'Connect USB, copy the file, open USB Drive (E:), and paste',
      'Delete the file to Recycle Bin',
      'Close the Start Menu',
    ],
    correctIndex: 0,
  },
  {
    id: 'exam_4',
    questionAr: 'للتثبيت الآمن لبرنامج جديد، أي تطبيق تفتح؟',
    questionEn: 'Which app should you open to safely install new programs?',
    optionsAr: ['متجر البرامج (App Store)', 'مجلد الصور', 'سلة المحذوفات'],
    optionsEn: ['App Store', 'Pictures folder', 'Recycle Bin'],
    correctIndex: 0,
  },
  {
    id: 'exam_5',
    questionAr: 'بعد الانتهاء من تحرير مستند مهم، ماذا يجب فعله قبل إغلاق البرنامج؟',
    questionEn: 'After finishing an important document, what must you do before closing the app?',
    optionsAr: ['حفظ المستند في مجلد المستندات', 'ضغط زر Esc فقط', 'فصل الفأرة'],
    optionsEn: ['Save the document to Documents', 'Press Esc only', 'Unplug the mouse'],
    correctIndex: 0,
  },
];

export interface SimulationSnapshotForEvaluation {
  hw: HardwareState;
  boot: BootState;
  desktop: DesktopState;
  vfs: Record<string, VFSNode>;
  installedApps: Record<string, InstalledAppRecord>;
  flags: SimulationFlags;
}

export function evaluateMissionCompletion(
  snap: SimulationSnapshotForEvaluation,
  levelId: number,
): boolean {
  const { hw, boot, flags, installedApps, vfs } = snap;
  switch (levelId) {
    case 1:
      return flags.inspectedParts.length >= 4;
    case 2:
      return hw.chargerConnected && boot.powerPhase === 'desktop';
    case 3:
      return (
        flags.openedRightClickMenu &&
        flags.usedShortcutCopy &&
        flags.usedShortcutPaste
      );
    case 4:
      return (
        snap.desktop.windows.some((w) => w.appId === 'settings') ||
        (flags.minimizedWindow && flags.maximizedWindow)
      ) && flags.minimizedWindow && flags.maximizedWindow;
    case 5: {
      const hasZip = Object.values(vfs).some((n) => n.type === 'zip');
      return flags.createdFolder && flags.renamedItem && (flags.compressedZip || hasZip);
    }
    case 6:
      return flags.openedNewTab && flags.downloadedFile;
    case 7:
      return (
        flags.installedStoreApp &&
        flags.launchedStoreApp &&
        Object.keys(installedApps).length > 0
      );
    case 8:
      return flags.savedDocument;
    case 9:
      return flags.playedMedia && flags.completedGameRound;
    case 10:
      return hw.usbConnected && flags.ranMaintenanceScan;
    default:
      return false;
  }
}

export function analyzeContextForOfflineTip(
  snap: SimulationSnapshotForEvaluation,
  activeLevelId: number,
  lang: Language,
): string | null {
  const activeWin = snap.desktop.windows.find(
    (w) => w.id === snap.desktop.activeWindowId && !w.isMinimized,
  );

  // Example from specification: learner trying Level 7 (App Store) but opens Pictures folder
  if (
    activeLevelId === 7 &&
    activeWin?.appId === 'explorer' &&
    snap.desktop.explorerCurrentFolderId === ROOT_IDS.PICTURES
  ) {
    return lang === 'ar'
      ? 'أنت الآن داخل مجلد الصور. لتثبيت برنامج جديد، افتح قائمة ابدأ ثم اختر متجر البرامج.'
      : 'You are currently inside the Pictures folder. To install a new program, open Start and choose App Store.';
  }

  if (
    activeLevelId === 8 &&
    activeWin?.appId === 'explorer' &&
    snap.desktop.explorerCurrentFolderId === ROOT_IDS.PICTURES
  ) {
    return lang === 'ar'
      ? 'مجلد الصور لعرض الصور، أما لإنشاء مستند وكتابته فافتح "برنامج الكتابة" من سطح المكتب أو قائمة ابدأ.'
      : 'Pictures is for viewing images. To write and format a document, open Document Writer from Desktop or Start.';
  }

  if (activeLevelId === 10 && !snap.hw.usbConnected && activeWin?.appId === 'explorer') {
    return lang === 'ar'
      ? 'وحدة التخزين USB غير موصولة بعد؛ وصّل ذاكرة USB من عتاد 3D أو شريط الأجهزة لتظهر باسم USB Drive (E:).'
      : 'The USB drive is not plugged in yet; connect it from the 3D view or hardware strip to mount USB Drive (E:).';
  }

  if (snap.boot.powerPhase === 'off' && !snap.hw.chargerConnected && snap.hw.batteryLevel <= 0) {
    return lang === 'ar'
      ? 'البطارية فارغة تماماً؛ وصّل الشاحن بمنفذ الشحن قبل الضغط على زر التشغيل.'
      : 'The battery is empty; connect the charger to the charging port before pressing Power.';
  }

  return null;
}

export function answerOfflineQuestion(
  question: string,
  snap: SimulationSnapshotForEvaluation,
  activeLevelId: number,
  lang: Language,
): string {
  const q = question.toLowerCase();
  const level = CURRICULUM_LEVELS.find((l) => l.id === activeLevelId);

  if (q.includes('مجلد') || q.includes('folder')) {
    return lang === 'ar'
      ? 'لإنشاء مجلد جديد: افتح "مستكشف الملفات" من سطح المكتب، ثم اضغط زر "مجلد جديد" في الشريط العلوي أو انقر بالزر الأيمن واختر "مجلد جديد".'
      : 'To create a new folder: open File Explorer from the Desktop, then click "New Folder" on the toolbar or right-click and choose "New Folder".';
  }

  if (q.includes('pin') || q.includes('دخول') || q.includes('قفل') || q.includes('رمز')) {
    return lang === 'ar'
      ? 'رمز الدخول التدريبي لنظام PC MASTER هو 000000 (ستة أصفار). اكتبه بلوحة المفاتيح واضغط Enter.'
      : 'The training sign-in PIN for PC MASTER is 000000 (six zeros). Type it and press Enter.';
  }

  if (q.includes('شاحن') || q.includes('بطارية') || q.includes('تشغيل') || q.includes('charger') || q.includes('power')) {
    return lang === 'ar'
      ? 'انتقل إلى "عتاد 3D والمنافذ" أو شريط الأجهزة، وصّل الشاحن بمنفذ الشحن، ثم اضغط زر التشغيل لبدء الإقلاع.'
      : 'Switch to "3D Hardware & Ports" or the hardware strip, connect the charger to the charging port, then press Power.';
  }

  if (q.includes('تثبيت') || q.includes('متجر') || q.includes('برنامج') || q.includes('install') || q.includes('store')) {
    return lang === 'ar'
      ? 'لتثبيت برنامج جديد: افتح قائمة ابدأ واختر "متجر البرامج"، ثم اضغط "تثبيت" بجانب البرنامج المطلوب وبعدها "تشغيل".'
      : 'To install an app: open Start -> App Store, click Install next to your chosen app, then click Launch.';
  }

  if (q.includes('نسخ') || q.includes('لصق') || q.includes('اختصار') || q.includes('copy') || q.includes('paste')) {
    return lang === 'ar'
      ? 'استخدم Ctrl+C للنسخ، وCtrl+V للصق، وCtrl+Z للتراجع، سواء بلوحة المفاتيح الحقيقية أو الافتراضية أسفل الشاشة.'
      : 'Use Ctrl+C to Copy, Ctrl+V to Paste, and Ctrl+Z to Undo using either your physical or virtual keyboard.';
  }

  if (q.includes('حذف') || q.includes('سلة') || q.includes('استعاد') || q.includes('delete') || q.includes('recycle')) {
    return lang === 'ar'
      ? 'عند حذف ملف ينتقل إلى "سلة المحذوفات". افتح سلة المحذوفات من سطح المكتب واضغط "استعادة" لإرجاع الملف لمكانه.'
      : 'Deleted files move to the Recycle Bin. Open Recycle Bin on the Desktop and click Restore to bring them back.';
  }

  if (level) {
    return lang === 'ar'
      ? `تلميح للدرس الحالي (${level.titleAr}): ${level.missionHintAr}`
      : `Hint for current level (${level.titleEn}): ${level.missionHintEn}`;
  }

  return lang === 'ar'
    ? 'أنا هنا لمساعدتك! اسألني عن أي زر أو مهمة مثل: كيف أنشئ مجلداً؟ أو كيف أثبت برنامجاً؟'
    : 'I am here to help! Ask me about any button or task, such as how to create a folder or install an app.';
}
