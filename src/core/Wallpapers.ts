import ancientRuinsImg from '../assets/images/ancient_ruins_wallpaper_1796241547785.jpg';
import windowsBloomImg from '../assets/images/wallpaper_pc_master_1796063255996.jpg';

const TIGER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="70%">
      <stop offset="0%" stop-color="#4e7834"/>
      <stop offset="55%" stop-color="#2c4920"/>
      <stop offset="100%" stop-color="#132210"/>
    </radialGradient>
    <radialGradient id="fur" cx="50%" cy="48%" r="48%">
      <stop offset="0%" stop-color="#fff4e3"/>
      <stop offset="45%" stop-color="#f5c07a"/>
      <stop offset="82%" stop-color="#d97428"/>
      <stop offset="100%" stop-color="#9e4312"/>
    </radialGradient>
    <radialGradient id="muzzle" cx="50%" cy="45%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="70%" stop-color="#f7eadb"/>
      <stop offset="100%" stop-color="#d9c2aa"/>
    </radialGradient>
    <radialGradient id="eye" cx="45%" cy="40%" r="50%">
      <stop offset="0%" stop-color="#f6d55c"/>
      <stop offset="65%" stop-color="#c98916"/>
      <stop offset="100%" stop-color="#4f2d06"/>
    </radialGradient>
    <filter id="softBlur" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <circle cx="190" cy="150" r="140" fill="#7cb342" opacity="0.24" filter="url(#softBlur)"/>
  <circle cx="1090" cy="180" r="170" fill="#8bc34a" opacity="0.22" filter="url(#softBlur)"/>
  <circle cx="640" cy="640" r="240" fill="#e6a15c" opacity="0.18" filter="url(#softBlur)"/>
  <path d="M295 160 C270 70 370 50 435 125 Z" fill="#c7641c"/>
  <path d="M320 148 C312 95 368 84 408 130 Z" fill="#f7e8d6"/>
  <path d="M985 160 C1010 70 910 50 845 125 Z" fill="#c7641c"/>
  <path d="M960 148 C968 95 912 84 872 130 Z" fill="#f7e8d6"/>
  <ellipse cx="640" cy="395" rx="340" ry="300" fill="url(#fur)"/>
  <path d="M285 390 Q245 470 330 565 Q410 645 505 660 L540 530 Z" fill="#f9efe3"/>
  <path d="M995 390 Q1035 470 950 565 Q870 645 775 660 L740 530 Z" fill="#f9efe3"/>
  <g fill="#221712" opacity="0.88">
    <path d="M595 125 Q640 148 685 125 Q640 165 595 125 Z"/>
    <path d="M555 170 Q640 202 725 170 Q640 218 555 170 Z"/>
    <path d="M525 220 Q640 250 755 220 Q640 264 525 220 Z"/>
    <path d="M410 185 Q470 215 510 265 Q450 238 395 215 Z"/>
    <path d="M870 185 Q810 215 770 265 Q830 238 885 215 Z"/>
    <path d="M350 265 Q425 280 475 318 Q405 305 335 295 Z"/>
    <path d="M930 265 Q855 280 805 318 Q875 305 945 295 Z"/>
    <path d="M325 350 Q405 355 450 380 Q385 385 315 382 Z"/>
    <path d="M955 350 Q875 355 830 380 Q895 385 965 382 Z"/>
    <path d="M355 445 Q420 442 465 462 Q405 470 345 472 Z"/>
    <path d="M925 445 Q860 442 815 462 Q875 470 935 472 Z"/>
  </g>
  <ellipse cx="495" cy="312" rx="68" ry="42" fill="#fff7ed" opacity="0.92"/>
  <ellipse cx="785" cy="312" rx="68" ry="42" fill="#fff7ed" opacity="0.92"/>
  <ellipse cx="500" cy="316" rx="44" ry="30" fill="#1a120d"/>
  <circle cx="500" cy="316" r="26" fill="url(#eye)"/>
  <circle cx="500" cy="316" r="12" fill="#0d0907"/>
  <circle cx="491" cy="306" r="6" fill="#ffffff" opacity="0.9"/>
  <ellipse cx="780" cy="316" rx="44" ry="30" fill="#1a120d"/>
  <circle cx="780" cy="316" r="26" fill="url(#eye)"/>
  <circle cx="780" cy="316" r="12" fill="#0d0907"/>
  <circle cx="771" cy="306" r="6" fill="#ffffff" opacity="0.9"/>
  <path d="M565 320 L715 320 L688 470 L592 470 Z" fill="#e69249" opacity="0.72"/>
  <ellipse cx="578" cy="542" rx="88" ry="62" fill="url(#muzzle)"/>
  <ellipse cx="702" cy="542" rx="88" ry="62" fill="url(#muzzle)"/>
  <ellipse cx="640" cy="606" rx="76" ry="52" fill="#fff9f2"/>
  <path d="M582 474 Q640 456 698 474 Q686 520 640 532 Q594 520 582 474 Z" fill="#d97f72"/>
  <path d="M588 478 Q640 465 692 478" stroke="#42221b" stroke-width="5" fill="none"/>
  <path d="M640 532 L640 568 Q610 588 575 574 M640 568 Q670 588 705 574" stroke="#2c1c18" stroke-width="6" fill="none" stroke-linecap="round"/>
  <g stroke="#ffffff" stroke-width="3" opacity="0.75" stroke-linecap="round">
    <line x1="530" y1="528" x2="310" y2="505"/>
    <line x1="525" y1="546" x2="290" y2="552"/>
    <line x1="532" y1="564" x2="318" y2="598"/>
    <line x1="750" y1="528" x2="970" y2="505"/>
    <line x1="755" y1="546" x2="990" y2="552"/>
    <line x1="748" y1="564" x2="962" y2="598"/>
  </g>
</svg>`;

export const TIGER_WALLPAPER_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(TIGER_SVG)}`;
export const ANCIENT_RUINS_WALLPAPER_SRC = ancientRuinsImg;
export const WINDOWS_BLOOM_WALLPAPER_SRC = windowsBloomImg;

export const WALLPAPER_PRESETS = [
  {
    id: 'ancient_ruins',
    ar: 'آثار ومعابد سياحية',
    en: 'Ancient Ruins & Temples',
    previewSrc: ancientRuinsImg,
  },
  {
    id: 'architectural',
    ar: 'أزرق ويندوز 10/11',
    en: 'Windows Bloom',
    previewSrc: windowsBloomImg,
  },
  {
    id: 'tiger',
    ar: 'النمر الكلاسيكي',
    en: 'Classic Tiger',
    previewSrc: TIGER_WALLPAPER_DATA_URI,
  },
  {
    id: 'slate',
    ar: 'أردوازي داكن',
    en: 'Deep Slate',
    previewGradient: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
  },
  {
    id: 'daylight',
    ar: 'نهاري هادئ',
    en: 'Soft Daylight',
    previewGradient: 'linear-gradient(135deg, #0369A1 0%, #0F172A 100%)',
  },
] as const;

export function getWallpaperStyle(wallpaperId: string): {
  background?: string;
  backgroundImage?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
} {
  if (wallpaperId === 'tiger') {
    return {
      backgroundImage: `url("${TIGER_WALLPAPER_DATA_URI}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  if (wallpaperId === 'slate') {
    return {
      background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)',
    };
  }
  if (wallpaperId === 'daylight') {
    return {
      background: 'linear-gradient(135deg, #0369A1 0%, #0F172A 100%)',
    };
  }
  if (wallpaperId === 'architectural') {
    return {
      backgroundImage: `url("${windowsBloomImg}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  // Default: Breathtaking ancient historic architectural ruins wallpaper
  return {
    backgroundImage: `url("${ancientRuinsImg}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}
