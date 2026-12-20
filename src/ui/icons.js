// Bespoke Joseon Anime SVG Icon Library (weapons, equipment, HUD badges)

export const WEAPON_ICONS = {
  hwando: `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M29.5 4.8C24.4 7.8 18.6 13.4 12.6 20.6L15.4 23.4C22.4 17.2 27.6 11.4 30.8 6.1C31.2 5.4 30.3 4.3 29.5 4.8Z" fill="url(#hwBlade)" stroke="#fff8e8" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M15.8 19.6C20.8 14.5 25.4 10.1 29.1 7.0" stroke="#fffdf6" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>
    <ellipse cx="13.8" cy="22.2" rx="4.4" ry="1.8" transform="rotate(45 13.8 22.2)" fill="#f6d58e" stroke="#6b4714" stroke-width="1.1"/>
    <path d="M12.2 23.8L7.4 28.6" stroke="#3c2418" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M12.2 23.8L7.4 28.6" stroke="#d9ae59" stroke-width="1.2" stroke-dasharray="1.8 2" stroke-linecap="round"/>
    <circle cx="6.7" cy="29.3" r="1.8" fill="#f6d58e"/>
    <path d="M6.4 30.7C5.4 32.1 5.6 33.4 4.5 34.4" stroke="#f27268" stroke-width="1.5" stroke-linecap="round"/>
    <defs>
      <linearGradient id="hwBlade" x1="12" y1="23" x2="31" y2="5" gradientUnits="userSpaceOnUse">
        <stop stop-color="#c9d6e4"/>
        <stop offset="0.65" stop-color="#f7fbff"/>
        <stop offset="1" stop-color="#ffeec2"/>
      </linearGradient>
    </defs>
  </svg>`,

  jangchang: `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5.5 30.5L22.6 13.4" stroke="#8a5a32" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M5.5 30.5L22.6 13.4" stroke="#f6d58e" stroke-width="0.9" stroke-dasharray="2 3.5" stroke-linecap="round"/>
    <path d="M21.4 14.6L31.4 4.6L26.2 15.6L20.4 17.8L21.4 14.6Z" fill="#f7fbff" stroke="#fff4d2" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M23.2 12.8L29.6 6.4" stroke="#7ee0c3" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="20.8" cy="15.2" r="2.0" fill="#f6d58e" stroke="#6b4714" stroke-width="0.9"/>
    <path d="M19.8 16.5C17.8 19.2 17.6 22.4 19.6 24.4C21.1 21.8 21.6 19.2 21.2 16.8Z" fill="#e0463b" stroke="#ffd2c8" stroke-width="0.9"/>
    <path d="M19.2 17.2C16.2 18.6 14.6 21.2 15.2 23.6" stroke="#ff7a6b" stroke-width="1.3" stroke-linecap="round"/>
  </svg>`,

  gakgung: `<svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M13.5 5.2C10.2 6.8 10.6 10.6 14.5 13.2C18.2 15.6 18.2 20.4 14.5 22.8C10.6 25.4 10.2 29.2 13.5 30.8" stroke="#f6d58e" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <path d="M13.5 5.2C10.2 6.8 10.6 10.6 14.5 13.2C18.2 15.6 18.2 20.4 14.5 22.8C10.6 25.4 10.2 29.2 13.5 30.8" stroke="#fff6e0" stroke-width="0.9" stroke-linecap="round" fill="none"/>
    <path d="M13.2 5.6L9.5 18L13.2 30.4" stroke="#d8f7ec" stroke-width="1.15" stroke-linecap="round" opacity="0.9"/>
    <path d="M9.6 18H28.8" stroke="#fff4d6" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M25.4 14.6L30.8 18L25.4 21.4L27.2 18L25.4 14.6Z" fill="#7ee0c3" stroke="#fffdf6" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M9.8 18L6.6 15.4M9.8 18L6.6 20.6" stroke="#f27268" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`
};

export function getItemIconSvg(item, color = '#f0e2c8') {
  if (!item) return '';
  if (item.slot === 'weapon') {
    const cls = item.weaponClass || 'hwando';
    if (cls === 'jangchang') {
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L15 9"/><path d="M14 10L20 4L17 11L13 12Z" fill="${color}33"/><path d="M13.2 11.4C11.8 13.2 12 15.4 13.4 16.5" stroke="#f27268"/></svg>`;
    }
    if (cls === 'gakgung') {
      return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5C6.5 4.8 7 7.6 10 9.4C12.5 11 12.5 13 10 14.6C7 16.4 6.5 19.2 9 20.5"/><path d="M8.8 4L6.2 12L8.8 20" stroke-width="1.1" opacity="0.8"/><path d="M6.4 12H20"/><path d="M17.2 9.5L20.5 12L17.2 14.5"/></svg>`;
    }
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 3.8C16 5.8 12.2 9.5 8.8 14L10.4 15.6C14.8 12 18.2 8.2 20.2 4.6Z" fill="${color}33"/><path d="M7.5 13.2L11.2 16.9"/><path d="M8.5 15.8L4.8 19.5"/></svg>`;
  }
  if (item.slot === 'armor') {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4L4 7L6 11L7.5 10V20H16.5V10L18 11L20 7L16 4L14 6.2H10L8 4Z" fill="${color}26"/><path d="M10 10H14M10 14H14" stroke-width="1.3"/></svg>`;
  }
  if (item.slot === 'talisman') {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5" fill="${color}28"/><circle cx="12" cy="9" r="2"/><path d="M12 14V21"/><path d="M9.5 16.5C10.5 18 10.5 19.5 9.8 21"/><path d="M14.5 16.5C13.5 18 13.5 19.5 14.2 21"/></svg>`;
  }
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8"><circle cx="12" cy="12" r="7" fill="${color}22"/></svg>`;
}
