import { StoreAppCatalogItem } from '../types/simulation';

export const STORE_APP_CATALOG: StoreAppCatalogItem[] = [
  {
    id: 'calculator',
    nameAr: 'الحاسبة الذكية',
    nameEn: 'Calculator Pro',
    categoryAr: 'أدوات مكتبية',
    categoryEn: 'Productivity',
    descAr: 'آلة حاسبة علمية ومكتبية سريعة لإجراء العمليات اليومية داخل النظام.',
    descEn: 'Fast scientific and everyday calculator integrated into PC MASTER OS.',
    version: '1.0',
    latestVersion: '1.2',
    sizeMb: 12,
  },
  {
    id: 'photostudio',
    nameAr: 'استوديو الصور',
    nameEn: 'Photo Studio',
    categoryAr: 'وسائط وتصميم',
    categoryEn: 'Media & Design',
    descAr: 'عرض وتعديل الصور من مجلد الصور مع فلاتر السطوع والتدوير.',
    descEn: 'View and adjust photos from your Pictures folder with brightness and rotation.',
    version: '1.0',
    latestVersion: '1.4',
    sizeMb: 38,
  },
  {
    id: 'codepad',
    nameAr: 'مفكرة الأكواد',
    nameEn: 'Code Pad',
    categoryAr: 'تطوير وملاحظات',
    categoryEn: 'Utilities',
    descAr: 'محرر نصوص سريعة وقصاصات برمجية مع حفظ مباشر إلى الملفات.',
    descEn: 'Lightweight plain-text and snippet scratchpad with instant file saving.',
    version: '1.0',
    latestVersion: '1.1',
    sizeMb: 18,
  },
  {
    id: 'securityshield',
    nameAr: 'درع الحماية',
    nameEn: 'Security Shield',
    categoryAr: 'الأمان والصيانة',
    categoryEn: 'Security',
    descAr: 'فحص سريع لأمان الجهاز وتنظيف الملفات المؤقتة وحماية التصفح.',
    descEn: 'Quick system security check, temporary file cleanup, and safe browsing guard.',
    version: '1.0',
    latestVersion: '2.0',
    sizeMb: 24,
  },
];

export interface SimulatedWebPage {
  url: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  sections: Array<{
    headingAr: string;
    headingEn: string;
    bodyAr: string;
    bodyEn: string;
  }>;
  downloadables?: Array<{
    fileName: string;
    labelAr: string;
    labelEn: string;
    type: 'document' | 'text' | 'zip';
    content: string;
  }>;
}

export const SIMULATED_PAGES: SimulatedWebPage[] = [
  {
    url: 'https://search.pcmaster',
    titleAr: 'محرك بحث PC MASTER',
    titleEn: 'PC MASTER Search',
    summaryAr: 'بوابة البحث التعليمية الآمنة للتدريب على التصفح وتنزيل الملفات.',
    summaryEn: 'Safe educational search portal for practicing web navigation and downloads.',
    sections: [
      {
        headingAr: 'روابط موصى بها للتدريب',
        headingEn: 'Recommended Training Links',
        bodyAr: 'استخدم شريط البحث أو افتح الصفحات التعليمية لاستكشاف أجزاء الحاسوب وتنزيل الملفات التدريبية.',
        bodyEn: 'Use the search bar or open educational pages to explore computer basics and download training files.',
      },
    ],
  },
  {
    url: 'https://learn.pcmaster/hardware',
    titleAr: 'موسوعة مكونات اللابتوب',
    titleEn: 'Laptop Hardware Encyclopedia',
    summaryAr: 'دليل تفاعلي لفهم الشاحن، البطارية، منافذ USB، لوحة اللمس والمعالج.',
    summaryEn: 'Interactive guide to chargers, batteries, USB ports, touchpads, and processors.',
    sections: [
      {
        headingAr: '1. منفذ الشحن والبطارية',
        headingEn: '1. Charging Port & Battery',
        bodyAr: 'يزوّد الشاحن البطارية بالطاقة الكهربائية اللازمة لتشغيل اللابتوب عند نفاد الشحن أو أثناء العمل الطويل.',
        bodyEn: 'The charger supplies power to charge the battery and keep the laptop running smoothly.',
      },
      {
        headingAr: '2. منافذ USB وملحقاتها',
        headingEn: '2. USB Ports & Peripherals',
        bodyAr: 'تُستخدم منافذ USB لتوصيل الفأرة الخارجية أو وحدات التخزين المحمولة (Flash Drive) لنقل الملفات بأمان.',
        bodyEn: 'USB ports connect external mice, keyboards, or flash drives to transfer files safely.',
      },
    ],
  },
  {
    url: 'https://downloads.pcmaster',
    titleAr: 'مركز التنزيلات التدريبي',
    titleEn: 'Training Downloads Center',
    summaryAr: 'قم بتنزيل ملفات تدريبية آمنة إلى مجلد التنزيلات (Downloads) وتعلّم التعامل معها.',
    summaryEn: 'Download safe training files directly into your Downloads folder and practice organizing them.',
    sections: [
      {
        headingAr: 'ملفات متاحة للتنزيل الفوري',
        headingEn: 'Files Ready for Download',
        bodyAr: 'اضغط على أي زر تنزيل بالأسفل ليصل الملف مباشرة إلى مجلد Downloads في مستكشف الملفات.',
        bodyEn: 'Click any download button below to save the file directly into your Downloads folder.',
      },
    ],
    downloadables: [
      {
        fileName: 'Computer_Safety_Checklist.doc',
        labelAr: 'دليل الأمان الرقمي (.doc)',
        labelEn: 'Digital Safety Checklist (.doc)',
        type: 'document',
        content: 'قائمة فحص الأمان الرقمي:\n1. لا تشارك كلمة المرور.\n2. استخدم الإزالة الآمنة قبل فصل USB.\n3. حدّث البرامج من المتجر الرسمي.',
      },
      {
        fileName: 'Shortcut_Reference.txt',
        labelAr: 'مرجع اختصارات لوحة المفاتيح (.txt)',
        labelEn: 'Keyboard Shortcuts Reference (.txt)',
        type: 'text',
        content: 'Ctrl+C : نسخ\nCtrl+V : لصق\nCtrl+Z : تراجع\nAlt+Tab : تبديل النوافذ',
      },
      {
        fileName: 'Sample_Resources.zip',
        labelAr: 'حزمة موارد مضغوطة (.zip)',
        labelEn: 'Sample Resources Pack (.zip)',
        type: 'zip',
        content: 'Sample compressed bundle',
      },
    ],
  },
  {
    url: 'https://safety.pcmaster',
    titleAr: 'أساسيات الأمان والصيانة',
    titleEn: 'Security & Maintenance Basics',
    summaryAr: 'كيف تحافظ على جهازك سريعاً وآمناً من خلال الفحص الدوري وتنظيم الملفات.',
    summaryEn: 'How to keep your computer fast and secure through regular checks and tidy storage.',
    sections: [
      {
        headingAr: 'الإغلاق الصحيح والصيانة',
        headingEn: 'Proper Shutdown & Maintenance',
        bodyAr: 'أغلق البرامج واحفظ مستنداتك قبل اختيار إيقاف التشغيل من قائمة ابدأ، ونفّذ فحص الصيانة من الإعدادات دورياً.',
        bodyEn: 'Save your documents and close apps before shutting down from the Start menu, and run periodic maintenance scans in Settings.',
      },
    ],
  },
];
