// Stylized Korean Sumukhwa (Ink-Wash) Portrait SVGs for key Joseon characters & archetypes

const PALETTES = {
  seoyeon: { bg1: '#1c3b36', bg2: '#0f1f1d', robe: '#3d8274', trim: '#f0e2c8', accent: '#7ee0c3', hat: 'binyeo' },
  jang: { bg1: '#422015', bg2: '#1a0e0a', robe: '#47332a', trim: '#ff9b42', accent: '#ff6a33', hat: 'band' },
  jinho: { bg1: '#1a2a3d', bg2: '#0d1520', robe: '#26425a', trim: '#c83b32', accent: '#7ee0c3', hat: 'gat' },
  yoon: { bg1: '#2e1f42', bg2: '#140e1f', robe: '#4a3066', trim: '#f6d58e', accent: '#d8b4fe', hat: 'binyeo' },
  yihwan: { bg1: '#4a1717', bg2: '#1b0b0b', robe: '#9e211c', trim: '#fbbf24', accent: '#f6d58e', hat: 'crown' },
  night_merchant: { bg1: '#2d1646', bg2: '#120a1c', robe: '#3e205c', trim: '#d8b4fe', accent: '#fbbf24', hat: 'satgat' },
  default: { bg1: '#2a241d', bg2: '#14110e', robe: '#4b5548', trim: '#d9ae59', accent: '#7ee0c3', hat: 'bun' }
};

export function getPortraitSvg(charId, seal = '인', size = 56) {
  const p = PALETTES[charId] || PALETTES.default;
  let headwear = '';
  if (p.hat === 'gat') {
    headwear = `
      <ellipse cx="32" cy="18" rx="22" ry="4.5" fill="#141314" stroke="${p.trim}" stroke-width="0.8"/>
      <path d="M23 18 L25 7 L39 7 L41 18 Z" fill="#181618" stroke="${p.trim}" stroke-width="0.7"/>
      <path d="M25 22 Q32 34 39 22" fill="none" stroke="${p.trim}" stroke-width="1.2"/>
    `;
  } else if (p.hat === 'crown') {
    headwear = `
      <path d="M23 19 L25 8 L39 8 L41 19 Z" fill="#161214" stroke="#fbbf24" stroke-width="1"/>
      <ellipse cx="18" cy="13" rx="6" ry="2.4" fill="#161214" stroke="#fbbf24" stroke-width="0.9"/>
      <ellipse cx="46" cy="13" rx="6" ry="2.4" fill="#161214" stroke="#fbbf24" stroke-width="0.9"/>
    `;
  } else if (p.hat === 'binyeo') {
    headwear = `
      <circle cx="32" cy="15" r="9.5" fill="#181414"/>
      <line x1="16" y1="15" x2="48" y2="15" stroke="${p.accent}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="48" cy="15" r="2.6" fill="${p.trim}"/>
    `;
  } else if (p.hat === 'satgat') {
    headwear = `<polygon points="32,5 8,21 56,21" fill="#8f6c42" stroke="#d9ae59" stroke-width="1"/>`;
  } else if (p.hat === 'band') {
    headwear = `
      <path d="M22 18 Q32 10 42 18" fill="#1f1b19"/>
      <rect x="22" y="15" width="20" height="3.2" rx="1.5" fill="${p.trim}"/>
    `;
  } else {
    headwear = `<circle cx="32" cy="13" r="5.5" fill="#1c1917"/>`;
  }

  const beard =
    charId === 'jang'
      ? '<path d="M26 30 Q32 38 38 30 L36 35 Q32 39 28 35 Z" fill="#2c2420"/>'
      : '';

  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" style="border-radius:10px; border:1.5px solid rgba(217,174,89,0.65); flex-shrink:0; box-shadow:0 4px 12px rgba(0,0,0,0.6);">
    <defs>
      <radialGradient id="pg_${charId || 'def'}" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </radialGradient>
    </defs>
    <rect width="64" height="64" fill="url(#pg_${charId || 'def'})"/>
    <circle cx="32" cy="28" r="22" fill="${p.accent}" opacity="0.1"/>
    <!-- Joseon Robe & White Dongjeong Collar -->
    <path d="M10 64 Q14 42 32 40 Q50 42 54 64 Z" fill="${p.robe}" stroke="${p.trim}" stroke-width="1.2"/>
    <path d="M24 41 L32 52 L40 41" fill="none" stroke="#f5eedc" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 51 L38 62" stroke="${p.trim}" stroke-width="2" stroke-linecap="round"/>
    <!-- Head & Face -->
    <ellipse cx="32" cy="26" rx="9" ry="10.5" fill="#eac5a0"/>
    <circle cx="28.5" cy="25" r="1.3" fill="#181513"/>
    <circle cx="35.5" cy="25" r="1.3" fill="#181513"/>
    <path d="M29 31 Q32 32.8 35 31" fill="none" stroke="#7c4a34" stroke-width="1.1" stroke-linecap="round"/>
    ${beard}
    ${headwear}
    <!-- Vermilion Mini Stamp -->
    <rect x="46" y="46" width="14" height="14" rx="3" fill="#b52b23" stroke="#f0b3a8" stroke-width="0.8"/>
    <text x="53" y="56.5" font-size="9.5" text-anchor="middle" fill="#f9ebd2" font-family="Noto Serif KR, serif" font-weight="700">${seal || '인'}</text>
  </svg>`;
}
