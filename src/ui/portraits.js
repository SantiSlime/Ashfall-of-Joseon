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

  // Layered swept anime forehead bangs & cheek-framing side locks + dual-band anime hair gloss arcs
  const frontHair =
    p.hat === 'monk'
      ? ''
      : `
      <path d="M20.5 21.5 Q22.5 10.5 32 10.5 Q41.5 10.5 43.5 21.5 Q40.2 15.8 36.2 22.5 Q34 15.5 31.2 23.2 Q28 15.8 25 22.5 Q22 17.5 20.5 21.5 Z" fill="${p.hair}"/>
      <path d="M19.8 21 Q19.2 31.5 22.8 37 Q22.4 29 23.2 23 Z" fill="${p.hair}"/>
      <path d="M44.2 21 Q44.8 31.5 41.2 37 Q41.6 29 40.8 23 Z" fill="${p.hair}"/>
      <path d="M24.2 16.4 Q28.2 13.6 31.5 15.2 M33.5 15.1 Q36.8 13.6 39.8 16.4" fill="none" stroke="${p.hairHi}" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>
      <path d="M26.5 18.2 Q32 16.2 37.5 18.2" fill="none" stroke="#ffffff" stroke-width="0.65" stroke-linecap="round" opacity="0.34"/>
    `;

  let headwear = '';
  if (p.hat === 'gat') {
    headwear = `
      <ellipse cx="32" cy="16.5" rx="23.5" ry="4.6" fill="#131115" stroke="${p.trim}" stroke-width="0.85"/>
      <ellipse cx="32" cy="16.5" rx="18" ry="2.8" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="0.6"/>
      <path d="M23.5 16.5 L25.2 6.2 Q32 4.8 38.8 6.2 L40.5 16.5 Z" fill="#19161d" stroke="${p.trim}" stroke-width="0.75"/>
      <path d="M24 22 Q32 37.5 40 22" fill="none" stroke="${p.trim}" stroke-width="1.15" stroke-dasharray="1.8 1.2"/>
    `;
  } else if (p.hat === 'crown') {
    headwear = `
      <path d="M23 17.5 L24.6 7.5 Q32 5.5 39.4 7.5 L41 17.5 Z" fill="#161217" stroke="#fbbf24" stroke-width="1"/>
      <path d="M24.5 12 Q32 10 39.5 12" fill="none" stroke="#fbbf24" stroke-width="0.9"/>
      <ellipse cx="17.5" cy="12" rx="6.2" ry="2.3" fill="#171318" stroke="#fbbf24" stroke-width="0.9"/>
      <ellipse cx="46.5" cy="12" rx="6.2" ry="2.3" fill="#171318" stroke="#fbbf24" stroke-width="0.9"/>
      <circle cx="32" cy="12" r="1.6" fill="#fde68a"/>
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
    ? `<path d="M24.6 22.6 L29.6 23.9 M39.4 22.6 L34.4 23.9" stroke="${p.hair}" stroke-width="1.35" stroke-linecap="round"/>`
    : `<path d="M24.6 23.1 Q27.2 21.8 29.5 23.1 M34.5 23.1 Q36.8 21.8 39.4 23.1" fill="none" stroke="${p.hair}" stroke-width="1.15" stroke-linecap="round"/>`;

  const mouth = p.smirk
    ? `<path d="M29.4 33.4 Q32.5 34.4 35.6 32.2" fill="none" stroke="#8a4b38" stroke-width="1.15" stroke-linecap="round"/>`
    : p.stern
      ? `<path d="M29.5 33.4 Q32 32.9 34.5 33.4" fill="none" stroke="#824937" stroke-width="1.15" stroke-linecap="round"/>`
      : `<path d="M29.3 33.0 Q32 35.1 34.7 33.0" fill="none" stroke="#995342" stroke-width="1.15" stroke-linecap="round"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" style="border-radius:11px; border:1.5px solid rgba(246,213,142,0.78); flex-shrink:0; box-shadow:0 5px 18px rgba(0,0,0,0.72), inset 0 0 12px rgba(246,213,142,0.2);">
    <defs>
      <radialGradient id="pg_${uid}" cx="50%" cy="30%" r="70%">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </radialGradient>
      <linearGradient id="eye_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#110d16"/>
        <stop offset="52%" stop-color="${p.eye}"/>
        <stop offset="100%" stop-color="${p.accent}"/>
      </linearGradient>
      <linearGradient id="skin_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f9dec6"/>
        <stop offset="68%" stop-color="#efc5a1"/>
        <stop offset="100%" stop-color="#dfae88"/>
      </linearGradient>
      <linearGradient id="robe_${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.robe}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="64" height="64" fill="url(#pg_${uid})"/>
    <!-- Sumukhwa Moon, Sansuhwa Ridge Silhouette & Drifting Blossom Petals -->
    <circle cx="32" cy="25" r="22.5" fill="${p.accent}" opacity="0.14"/>
    <circle cx="32" cy="25" r="18.2" fill="none" stroke="${p.trim}" stroke-width="0.6" stroke-dasharray="3 2.5" opacity="0.36"/>
    <path d="M0 52 L11 39 L22 46 L35 37 L49 45 L64 38 L64 64 L0 64 Z" fill="rgba(0,0,0,0.22)"/>
    <ellipse cx="10.5" cy="14" rx="2.1" ry="1.0" transform="rotate(-28 10.5 14)" fill="${p.accent}" opacity="0.45"/>
    <ellipse cx="53.5" cy="22" rx="1.9" ry="0.9" transform="rotate(24 53.5 22)" fill="${p.trim}" opacity="0.42"/>
    ${backHair}
    <!-- Neck & Cel Shadow -->
    <rect x="28.2" y="34.5" width="7.6" height="8.5" rx="3" fill="#dba984"/>
    <path d="M28.2 35.8 Q32 39.4 35.8 35.8 L35.8 39.2 Q32 41.4 28.2 39.2 Z" fill="#b37b59" opacity="0.62"/>
    <!-- Joseon Layered Hanbok with Shaded Folds & Crisp White Dongjeong V-Collar -->
    <path d="M8 64 Q13 42.8 32 41 Q51 42.8 56 64 Z" fill="url(#robe_${uid})" stroke="${p.trim}" stroke-width="1.25"/>
    <path d="M16 64 Q18 48 32 44 Q46 48 48 64 Z" fill="rgba(0,0,0,0.20)"/>
    <path d="M22.8 41.5 L32 53.2 L41.2 41.5" fill="none" stroke="#fcf6e8" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M32 52.5 L39 63" stroke="${p.trim}" stroke-width="2.1" stroke-linecap="round"/>
    <path d="M34.8 54.4 L31.2 63" stroke="${p.trim}" stroke-width="1.5" stroke-linecap="round" opacity="0.82"/>
    <circle cx="35.5" cy="54.2" r="2.2" fill="${p.trim}" stroke="#fff6d6" stroke-width="0.45"/>
    <!-- Tapered Anime Jawline, Subtle Rim Highlight & Ears -->
    <circle cx="21.4" cy="28" r="2.1" fill="#e5b994"/>
    <circle cx="42.6" cy="28" r="2.1" fill="#e5b994"/>
    <path d="M22.2 21.5 Q22 14.5 32 14.5 Q42 14.5 41.8 21.5 Q41.5 31.2 37.2 35.4 Q32 38.6 26.8 35.4 Q22.5 31.2 22.2 21.5 Z" fill="url(#skin_${uid})" stroke="rgba(90,48,30,0.42)" stroke-width="0.65"/>
    <!-- Subtle Warm Coral Cheek Blush -->
    <ellipse cx="25.0" cy="30.6" rx="2.6" ry="1.35" fill="#ec7c7c" opacity="0.30"/>
    <ellipse cx="39.0" cy="30.6" rx="2.6" ry="1.35" fill="#ec7c7c" opacity="0.30"/>
    <!-- Expressive Anime Almond Eyes with Jewel Iris Gradient, Lower Crescent Glow & Dual Sparkle Glints -->
    <g>
      <ellipse cx="27.2" cy="27.2" rx="2.8" ry="2.28" fill="#fffdf8"/>
      <ellipse cx="36.8" cy="27.2" rx="2.8" ry="2.28" fill="#fffdf8"/>
      <ellipse cx="27.4" cy="27.3" rx="2.0" ry="2.1" fill="url(#eye_${uid})"/>
      <ellipse cx="36.6" cy="27.3" rx="2.0" ry="2.1" fill="url(#eye_${uid})"/>
      <!-- Luminous anime lower iris crescent -->
      <path d="M26.0 28.4 Q27.4 29.4 28.8 28.4" fill="none" stroke="#ffffff" stroke-width="0.65" stroke-linecap="round" opacity="0.62"/>
      <path d="M35.2 28.4 Q36.6 29.4 38.0 28.4" fill="none" stroke="#ffffff" stroke-width="0.65" stroke-linecap="round" opacity="0.62"/>
      <circle cx="27.4" cy="27.2" r="0.96" fill="#100c14"/>
      <circle cx="36.6" cy="27.2" r="0.96" fill="#100c14"/>
      <!-- Dual glossy white anime catchlights -->
      <circle cx="26.5" cy="26.2" r="0.76" fill="#ffffff"/>
      <circle cx="28.2" cy="28.3" r="0.38" fill="#ffffff"/>
      <circle cx="35.7" cy="26.2" r="0.76" fill="#ffffff"/>
      <circle cx="37.4" cy="28.3" r="0.38" fill="#ffffff"/>
      <!-- Curved dark winged anime upper & delicate lower eyelashes -->
      <path d="M23.8 26.2 Q27.2 23.8 30.1 26.2" fill="none" stroke="#141016" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M40.2 26.2 Q36.8 23.8 33.9 26.2" fill="none" stroke="#141016" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M25.4 29.3 Q27.2 29.9 29.0 29.3 M35.0 29.3 Q36.8 29.9 38.6 29.3" fill="none" stroke="#422a24" stroke-width="0.48" opacity="0.6"/>
    </g>
    ${brows}
    <!-- Delicate Anime Nose Shadow, Highlight & Mouth -->
    <path d="M31.6 29.7 L32.3 30.8" stroke="#ba8463" stroke-width="0.9" stroke-linecap="round"/>
    <circle cx="31.5" cy="29.9" r="0.42" fill="#fff4e6" opacity="0.7"/>
    ${mouth}
    ${beard}
    ${frontHair}
    ${headwear}
    <!-- Fine Dancheong Corner Gold Filigree & Vermilion Dojang Stamp -->
    <path d="M3 10.5 L3 3 L10.5 3 M53.5 3 L61 3 L61 10.5 M3 53.5 L3 61 L10.5 61" fill="none" stroke="${p.trim}" stroke-width="1.05" opacity="0.7"/>
    <rect x="46.5" y="46.5" width="14" height="14" rx="3" fill="#b82920" stroke="#f5c0b5" stroke-width="0.85"/>
    <text x="53.5" y="57" font-size="9.5" text-anchor="middle" fill="#fff0d6" font-family="Noto Serif KR, serif" font-weight="800">${seal || '인'}</text>
  </svg>`;
}
