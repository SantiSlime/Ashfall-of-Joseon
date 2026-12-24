// Expressive Anime-Style Korean Sumukhwa (Ink-Wash) Portrait SVGs for Joseon Companions & Townsfolk

const PALETTES = {
  seoyeon: {
    bg1: '#1d4942',
    bg2: '#0c1c1a',
    robe: '#3d8274',
    trim: '#f4e7ce',
    accent: '#7ee0c3',
    eye: '#2ea88d',
    hair: '#1a151c',
    hairHi: '#42364d',
    hat: 'binyeo',
    gender: 'f'
  },
  jang: {
    bg1: '#4f2416',
    bg2: '#170b08',
    robe: '#4a342a',
    trim: '#ff9b42',
    accent: '#ff7038',
    eye: '#a65422',
    hair: '#241c18',
    hairHi: '#524037',
    hat: 'band',
    beard: true,
    stern: true
  },
  jinho: {
    bg1: '#1a324a',
    bg2: '#0b141f',
    robe: '#274663',
    trim: '#d64238',
    accent: '#7ee0c3',
    eye: '#3876a8',
    hair: '#151924',
    hairHi: '#394563',
    hat: 'gat',
    stern: true
  },
  yoon: {
    bg1: '#372152',
    bg2: '#130b1f',
    robe: '#513470',
    trim: '#f6d58e',
    accent: '#d8b4fe',
    eye: '#7c4ab8',
    hair: '#1c1526',
    hairHi: '#4e3c6b',
    hat: 'binyeo',
    gender: 'f'
  },
  yihwan: {
    bg1: '#591a1a',
    bg2: '#190808',
    robe: '#a6221c',
    trim: '#fbbf24',
    accent: '#fde08a',
    eye: '#b57b1b',
    hair: '#161318',
    hairHi: '#3e3545',
    hat: 'crown',
    stern: true
  },
  night_merchant: {
    bg1: '#351954',
    bg2: '#11081c',
    robe: '#452366',
    trim: '#d8b4fe',
    accent: '#fbbf24',
    eye: '#9352d4',
    hair: '#191421',
    hairHi: '#46385c',
    hat: 'gat',
    smirk: true
  },
  t_cheolsu: {
    bg1: '#233b42',
    bg2: '#0e181c',
    robe: '#4a5a5c',
    trim: '#d9ae59',
    accent: '#7ee0c3',
    eye: '#3e5e68',
    hair: '#696c70',
    hairHi: '#a4a9b0',
    hat: 'satgat',
    beard: true
  },
  t_okbun: {
    bg1: '#422c3c',
    bg2: '#181017',
    robe: '#7b4d6e',
    trim: '#f3d9b1',
    accent: '#f5b7d2',
    eye: '#7b4c6e',
    hair: '#211920',
    hairHi: '#4d3b4b',
    hat: 'binyeo',
    gender: 'f'
  },
  t_soyeon: {
    bg1: '#254032',
    bg2: '#0e1a14',
    robe: '#4c785c',
    trim: '#f0e2c8',
    accent: '#86efac',
    eye: '#368054',
    hair: '#1e1918',
    hairHi: '#4a3d3a',
    hat: 'binyeo',
    gender: 'f'
  },
  t_minsu: {
    bg1: '#212d42',
    bg2: '#0d131d',
    robe: '#374c6b',
    trim: '#e7d5b5',
    accent: '#93c5fd',
    eye: '#3b6496',
    hair: '#17171d',
    hairHi: '#3d3e4f',
    hat: 'gat'
  },
  t_monk: {
    bg1: '#33363b',
    bg2: '#141518',
    robe: '#646b73',
    trim: '#d9ae59',
    accent: '#fde68a',
    eye: '#59554e',
    hair: '#2e2b29',
    hairHi: '#4d4844',
    hat: 'monk'
  },
  t_yeon: {
    bg1: '#4a2936',
    bg2: '#1a0e14',
    robe: '#b04860',
    trim: '#f7e6c4',
    accent: '#fda4af',
    eye: '#8c3a50',
    hair: '#1e161a',
    hairHi: '#4f3a44',
    hat: 'daenggi',
    gender: 'f'
  },
  t_bae: {
    bg1: '#1d2b3b',
    bg2: '#0b121a',
    robe: '#3b4856',
    trim: '#d9ae59',
    accent: '#7ee0c3',
    eye: '#4b6882',
    hair: '#4a4e54',
    hairHi: '#88909a',
    hat: 'gat',
    beard: true,
    stern: true
  },
  t_seokjin: {
    bg1: '#2e3322',
    bg2: '#12150d',
    robe: '#5c5340',
    trim: '#c9b898',
    accent: '#a3e635',
    eye: '#596b38',
    hair: '#2b241d',
    hairHi: '#5e5042',
    hat: 'satgat',
    beard: true
  },
  t_park: {
    bg1: '#4a1f1c',
    bg2: '#1a0a09',
    robe: '#7c2d26',
    trim: '#f6d58e',
    accent: '#fca5a5',
    eye: '#8a352c',
    hair: '#1c181a',
    hairHi: '#4a3d42',
    hat: 'gat',
    stern: true
  },
  amb_sunja: {
    bg1: '#2d3b29',
    bg2: '#121910',
    robe: '#6b7b5c',
    trim: '#f0e2c8',
    accent: '#bef264',
    eye: '#4a6b44',
    hair: '#2a2422',
    hairHi: '#5c504b',
    hat: 'binyeo',
    gender: 'f'
  },
  amb_minho: {
    bg1: '#1c3e38',
    bg2: '#0b1a17',
    robe: '#3b6e64',
    trim: '#e2d5b8',
    accent: '#6ee7b7',
    eye: '#2d8a72',
    hair: '#1a1a22',
    hairHi: '#434357',
    hat: 'bun'
  },
  amb_dohyun: {
    bg1: '#1b2838',
    bg2: '#0b1118',
    robe: '#263547',
    trim: '#c83b32',
    accent: '#93c5fd',
    eye: '#375e8a',
    hair: '#151821',
    hairHi: '#3d455e',
    hat: 'gat',
    stern: true
  },
  amb_jeongwoo: {
    bg1: '#2d3345',
    bg2: '#12151f',
    robe: '#d8cdb8',
    trim: '#2a4566',
    accent: '#93c5fd',
    eye: '#36567d',
    hair: '#1b1d26',
    hairHi: '#484d63',
    hat: 'gat'
  },
  amb_jimin: {
    bg1: '#4d2431',
    bg2: '#1c0c12',
    robe: '#c95b6c',
    trim: '#f6d58e',
    accent: '#fbcfe8',
    eye: '#a8425c',
    hair: '#1e161a',
    hairHi: '#543c48',
    hat: 'daenggi',
    gender: 'f'
  },
  amb_guk: {
    bg1: '#452618',
    bg2: '#190d08',
    robe: '#4b382c',
    trim: '#d9ae59',
    accent: '#fb923c',
    eye: '#945225',
    hair: '#241b16',
    hairHi: '#574236',
    hat: 'band'
  },
  amb_dalsoo: {
    bg1: '#1f3740',
    bg2: '#0c161a',
    robe: '#455a66',
    trim: '#c9b898',
    accent: '#7dd3fc',
    eye: '#396273',
    hair: '#4f555c',
    hairHi: '#8a939e',
    hat: 'satgat',
    beard: true
  },
  amb_haerin: {
    bg1: '#4a2230',
    bg2: '#1a0b10',
    robe: '#8f4354',
    trim: '#f6d58e',
    accent: '#fda4af',
    eye: '#8c3b50',
    hair: '#1d151b',
    hairHi: '#4f3848',
    hat: 'binyeo',
    gender: 'f',
    smirk: true
  },
  amb_palace_han: {
    bg1: '#521a1a',
    bg2: '#1c0808',
    robe: '#82221e',
    trim: '#f6d58e',
    accent: '#fde047',
    eye: '#994726',
    hair: '#181418',
    hairHi: '#473c47',
    hat: 'gat',
    stern: true
  },
  amb_yeon: {
    bg1: '#3b342b',
    bg2: '#171410',
    robe: '#7c7468',
    trim: '#f0e2c8',
    accent: '#fde68a',
    eye: '#6e6254',
    hair: '#9c9ea3',
    hairHi: '#d4d6dc',
    hat: 'binyeo',
    gender: 'f'
  },
  shrine: {
    bg1: '#23423c',
    bg2: '#0d1a18',
    robe: '#2e6b5e',
    trim: '#fbbf24',
    accent: '#7ee0c3',
    eye: '#fbbf24',
    hair: '#d9e5e0',
    hairHi: '#ffffff',
    hat: 'crown'
  },
  default: {
    bg1: '#2e261e',
    bg2: '#14100c',
    robe: '#495a4f',
    trim: '#d9ae59',
    accent: '#7ee0c3',
    eye: '#3a7a6a',
    hair: '#1c1817',
    hairHi: '#473d3b',
    hat: 'bun'
  }
};

export function getPortraitSvg(charId, seal = '인', size = 56) {
  const safeId = typeof charId === 'string' && charId ? charId : 'default';
  const p = PALETTES[safeId] || PALETTES.default;
  const uid = safeId.replace(/[^a-zA-Z0-9_]/g, '') + '_' + size;

  // Flowing anime back hair behind neck/shoulders
  const backHair =
    p.hat === 'monk'
      ? ''
      : p.gender === 'f'
        ? `<path d="M18 22 Q15 36 19 46 L45 46 Q49 36 46 22 Q32 10 18 22 Z" fill="${p.hair}"/>`
        : `<path d="M20 22 Q19 32 22 40 L42 40 Q45 32 44 22 Q32 12 20 22 Z" fill="${p.hair}"/>`;

  // Layered swept anime forehead bangs & cheek-framing side locks + hair sheen arc
  const frontHair =
    p.hat === 'monk'
      ? ''
      : `
      <path d="M21 21 Q23 11 32 11 Q41 11 43 21 Q40 16 36 22 Q34 16 31 23 Q28 16 25 22 Q22 18 21 21 Z" fill="${p.hair}"/>
      <path d="M20 21 Q19.5 31 23 36 Q22.5 29 23.2 23 Z" fill="${p.hair}"/>
      <path d="M44 21 Q44.5 31 41 36 Q41.5 29 40.8 23 Z" fill="${p.hair}"/>
      <path d="M25.5 16.5 Q32 13.8 38.5 16.5" fill="none" stroke="${p.hairHi}" stroke-width="1.35" stroke-linecap="round" opacity="0.72"/>
    `;

  let headwear = '';
  if (p.hat === 'gat') {
    headwear = `
      <ellipse cx="32" cy="16.5" rx="23.5" ry="4.6" fill="#131115" stroke="${p.trim}" stroke-width="0.85"/>
      <ellipse cx="32" cy="16.5" rx="18" ry="2.8" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="0.6"/>
      <path d="M23.5 16.5 L25.2 6.2 Q32 4.8 38.8 6.2 L40.5 16.5 Z" fill="#19161d" stroke="${p.trim}" stroke-width="0.75"/>
      <path d="M24 22 Q32 37.5 40 22" fill="none" stroke="${p.trim}" stroke-width="1.15" stroke-dasharray="1.8 1.2"/>
    `;
  } else if (p.hat === 'crown') {
    headwear = `
      <path d="M23 17.5 L24.6 7.5 Q32 5.5 39.4 7.5 L41 17.5 Z" fill="#161217" stroke="#fbbf24" stroke-width="1"/>
      <path d="M24.5 12 Q32 10 39.5 12" fill="none" stroke="#fbbf24" stroke-width="0.9"/>
      <ellipse cx="17.5" cy="12" rx="6.2" ry="2.3" fill="#171318" stroke="#fbbf24" stroke-width="0.9"/>
      <ellipse cx="46.5" cy="12" rx="6.2" ry="2.3" fill="#171318" stroke="#fbbf24" stroke-width="0.9"/>
      <circle cx="32" cy="12" r="1.5" fill="#fde68a"/>
    `;
  } else if (p.hat === 'binyeo') {
    headwear = `
      <circle cx="32" cy="12.5" r="7.5" fill="${p.hair}"/>
      <line x1="15" y1="13" x2="49" y2="13" stroke="${p.accent}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="49" cy="13" r="2.7" fill="${p.trim}" stroke="${p.accent}" stroke-width="0.8"/>
      <circle cx="15" cy="13" r="1.6" fill="${p.trim}"/>
    `;
  } else if (p.hat === 'daenggi') {
    headwear = `
      <circle cx="22" cy="14" r="4.2" fill="${p.hair}"/>
      <circle cx="42" cy="14" r="4.2" fill="${p.hair}"/>
      <path d="M19 15 L15 24 M45 15 L49 24" stroke="#d64238" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="22" cy="14" r="1.5" fill="#f6d58e"/>
      <circle cx="42" cy="14" r="1.5" fill="#f6d58e"/>
    `;
  } else if (p.hat === 'satgat') {
    headwear = `
      <polygon points="32,4 6,19.5 58,19.5" fill="#997346" stroke="#d9ae59" stroke-width="1"/>
      <line x1="18" y1="14" x2="46" y2="14" stroke="#6e4f2c" stroke-width="0.8"/>
    `;
  } else if (p.hat === 'band') {
    headwear = `
      <rect x="21" y="15" width="22" height="3.6" rx="1.6" fill="${p.trim}" stroke="#fde68a" stroke-width="0.6"/>
      <path d="M43 16.8 L48.5 20.5" stroke="${p.trim}" stroke-width="2" stroke-linecap="round"/>
    `;
  } else if (p.hat === 'bun') {
    headwear = `
      <circle cx="32" cy="10.5" r="5" fill="${p.hair}"/>
      <rect x="28.5" y="12.5" width="7" height="1.8" rx="0.8" fill="${p.trim}"/>
    `;
  }

  const beard = p.beard
    ? `<path d="M25.5 32 Q32 40.5 38.5 32 L36.8 36.8 Q32 41 27.2 36.8 Z" fill="${p.hair}" opacity="0.92"/>`
    : '';

  const brows = p.stern
    ? `<path d="M24.8 22.8 L29.6 24.0 M39.2 22.8 L34.4 24.0" stroke="${p.hair}" stroke-width="1.35" stroke-linecap="round"/>`
    : `<path d="M24.8 23.2 Q27.2 22.0 29.5 23.2 M34.5 23.2 Q36.8 22.0 39.2 23.2" fill="none" stroke="${p.hair}" stroke-width="1.15" stroke-linecap="round"/>`;

  const mouth = p.smirk
    ? `<path d="M29.4 33.4 Q32.5 34.4 35.6 32.2" fill="none" stroke="#8a4b38" stroke-width="1.15" stroke-linecap="round"/>`
    : p.stern
      ? `<path d="M29.5 33.4 Q32 32.9 34.5 33.4" fill="none" stroke="#824937" stroke-width="1.15" stroke-linecap="round"/>`
      : `<path d="M29.3 33.0 Q32 35.0 34.7 33.0" fill="none" stroke="#995342" stroke-width="1.15" stroke-linecap="round"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" style="border-radius:11px; border:1.5px solid rgba(246,213,142,0.72); flex-shrink:0; box-shadow:0 5px 16px rgba(0,0,0,0.68), inset 0 0 10px rgba(246,213,142,0.18);">
    <defs>
      <radialGradient id="pg_${uid}" cx="50%" cy="32%" r="68%">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </radialGradient>
      <linearGradient id="eye_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#141018"/>
        <stop offset="55%" stop-color="${p.eye}"/>
        <stop offset="100%" stop-color="${p.accent}"/>
      </linearGradient>
      <linearGradient id="skin_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f7dac0"/>
        <stop offset="100%" stop-color="#e3b690"/>
      </linearGradient>
    </defs>
    <rect width="64" height="64" fill="url(#pg_${uid})"/>
    <!-- Sumukhwa Moon & Halo Backdrop -->
    <circle cx="32" cy="27" r="22" fill="${p.accent}" opacity="0.11"/>
    <circle cx="32" cy="27" r="18.5" fill="none" stroke="${p.trim}" stroke-width="0.6" stroke-dasharray="3 2.5" opacity="0.32"/>
    ${backHair}
    <!-- Neck & Cel Shadow -->
    <rect x="28.2" y="34.5" width="7.6" height="8.5" rx="3" fill="#d9a984"/>
    <path d="M28.2 36 Q32 39.2 35.8 36 L35.8 39 Q32 41.2 28.2 39 Z" fill="#b88463" opacity="0.55"/>
    <!-- Joseon Layered Hanbok & Crisp White Dongjeong V-Collar -->
    <path d="M8 64 Q13 43 32 41 Q51 43 56 64 Z" fill="${p.robe}" stroke="${p.trim}" stroke-width="1.25"/>
    <path d="M16 64 Q18 48 32 44 Q46 48 48 64 Z" fill="rgba(0,0,0,0.16)"/>
    <path d="M23.5 41.5 L32 53 L40.5 41.5" fill="none" stroke="#fbf5e6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 52.5 L39 63" stroke="${p.trim}" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="35.5" cy="54.2" r="2.1" fill="${p.trim}"/>
    <!-- Tapered Anime Jawline & Ears -->
    <circle cx="21.5" cy="28" r="2.1" fill="#e5b994"/>
    <circle cx="42.5" cy="28" r="2.1" fill="#e5b994"/>
    <path d="M22.2 21.5 Q22 14.5 32 14.5 Q42 14.5 41.8 21.5 Q41.5 31.2 37.2 35.4 Q32 38.6 26.8 35.4 Q22.5 31.2 22.2 21.5 Z" fill="url(#skin_${uid})" stroke="rgba(90,48,30,0.38)" stroke-width="0.65"/>
    <!-- Subtle Warm Coral Cheek Blush -->
    <ellipse cx="25.2" cy="30.6" rx="2.5" ry="1.3" fill="#e87a7a" opacity="0.28"/>
    <ellipse cx="38.8" cy="30.6" rx="2.5" ry="1.3" fill="#e87a7a" opacity="0.28"/>
    <!-- Expressive Anime Almond Eyes with Colored Iris Gradient & Dual Sparkle Glints -->
    <g>
      <ellipse cx="27.2" cy="27.2" rx="2.75" ry="2.25" fill="#fffdf8"/>
      <ellipse cx="36.8" cy="27.2" rx="2.75" ry="2.25" fill="#fffdf8"/>
      <ellipse cx="27.4" cy="27.3" rx="1.95" ry="2.05" fill="url(#eye_${uid})"/>
      <ellipse cx="36.6" cy="27.3" rx="1.95" ry="2.05" fill="url(#eye_${uid})"/>
      <circle cx="27.4" cy="27.3" r="0.95" fill="#100c14"/>
      <circle cx="36.6" cy="27.3" r="0.95" fill="#100c14"/>
      <!-- Dual glossy white anime catchlights -->
      <circle cx="26.5" cy="26.3" r="0.72" fill="#ffffff"/>
      <circle cx="28.1" cy="28.3" r="0.36" fill="#ffffff"/>
      <circle cx="35.7" cy="26.3" r="0.72" fill="#ffffff"/>
      <circle cx="37.3" cy="28.3" r="0.36" fill="#ffffff"/>
      <!-- Curved dark winged anime eyelashes -->
      <path d="M24.0 26.3 Q27.2 24.0 30.0 26.2" fill="none" stroke="#141016" stroke-width="1.35" stroke-linecap="round"/>
      <path d="M40.0 26.3 Q36.8 24.0 34.0 26.2" fill="none" stroke="#141016" stroke-width="1.35" stroke-linecap="round"/>
    </g>
    ${brows}
    <!-- Delicate Anime Nose Shadow & Mouth -->
    <path d="M31.6 29.8 L32.3 30.8" stroke="#be8b6a" stroke-width="0.9" stroke-linecap="round"/>
    ${mouth}
    ${beard}
    ${frontHair}
    ${headwear}
    <!-- Fine Corner Gold Accent & Vermilion Dojang Stamp -->
    <path d="M3 10 L3 3 L10 3" fill="none" stroke="${p.trim}" stroke-width="1" opacity="0.65"/>
    <rect x="46.5" y="46.5" width="14" height="14" rx="3" fill="#b82920" stroke="#f5c0b5" stroke-width="0.85"/>
    <text x="53.5" y="57" font-size="9.5" text-anchor="middle" fill="#fff0d6" font-family="Noto Serif KR, serif" font-weight="800">${seal || '인'}</text>
  </svg>`;
}
