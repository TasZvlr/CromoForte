import { randomBytes } from 'node:crypto';
import { LOGO_IMG_PATH } from './config.js';

export type LogoVariant = 'header' | 'hero' | 'footer';

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Renderiza o logotipo oficial da CROMOFORTE (SVG vetorial inline ou imagem).
 */
export function renderLogo(variant: LogoVariant = 'header'): string {
  const safeVariant: LogoVariant =
    variant === 'hero' || variant === 'footer' ? variant : 'header';

  const imgPath = LOGO_IMG_PATH.trim();
  if (imgPath !== '') {
    const src = escapeHtmlAttr(imgPath);
    return `<img src="${src}" alt="CROMOFORTE" class="brand-logo-img brand-logo-img--${safeVariant}" decoding="async">`;
  }

  const uid = `cf_${randomBytes(4).toString('hex')}`;
  const metalGrad = `${uid}_metal`;
  const ringGrad = `${uid}_ring`;
  const cyanGrad = `${uid}_cyan`;
  const textGrad = `${uid}_text`;

  if (safeVariant === 'hero') {
    return `<svg class="brand-logo-svg brand-logo-svg--hero" viewBox="0 0 120 120" width="108" height="108" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CROMOFORTE">
  <defs>
    <linearGradient id="${metalGrad}" x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="50%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <linearGradient id="${ringGrad}" x1="20" y1="20" x2="100" y2="100" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#e2e8f0"/>
      <stop offset="55%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <linearGradient id="${cyanGrad}" x1="34" y1="28" x2="88" y2="92" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="55%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
  </defs>
  <circle cx="60" cy="60" r="56" fill="#0b1121" fill-opacity="0.78" stroke="url(#${ringGrad})" stroke-width="1.5" stroke-opacity="0.45"/>
  <g stroke="url(#${metalGrad})" stroke-width="5.5" stroke-linecap="round">
    <line x1="60" y1="7" x2="60" y2="15"/>
    <line x1="60" y1="105" x2="60" y2="113"/>
    <line x1="7" y1="60" x2="15" y2="60"/>
    <line x1="105" y1="60" x2="113" y2="60"/>
    <line x1="22.5" y1="22.5" x2="28.2" y2="28.2"/>
    <line x1="91.8" y1="91.8" x2="97.5" y2="97.5"/>
    <line x1="97.5" y1="22.5" x2="91.8" y2="28.2"/>
    <line x1="28.2" y1="91.8" x2="22.5" y2="97.5"/>
  </g>
  <circle cx="60" cy="60" r="44" stroke="url(#${metalGrad})" stroke-width="5"/>
  <circle cx="60" cy="60" r="36" stroke="#334155" stroke-width="1.5" stroke-dasharray="4 4"/>
  <path d="M77.5 42.5C73.2 37.3 66.9 34 60 34C45.6 34 34 45.6 34 60C34 74.4 45.6 86 60 86C67.1 86 73.5 82.6 77.8 77.2" stroke="url(#${cyanGrad})" stroke-width="11" stroke-linecap="round"/>
  <path d="M74.5 44.8C70.9 40.5 65.8 37.8 60 37.8C47.7 37.8 37.8 47.7 37.8 60" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-opacity="0.75"/>
  <circle cx="82" cy="60" r="3.2" fill="#38bdf8"/>
</svg>`;
  }

  const width = safeVariant === 'footer' ? '184' : '204';
  const height = safeVariant === 'footer' ? '38' : '42';

  return `<svg class="brand-logo-svg brand-logo-svg--${safeVariant}" viewBox="0 0 248 48" width="${width}" height="${height}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CROMOFORTE">
  <defs>
    <linearGradient id="${metalGrad}" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="50%" stop-color="#cbd5e1"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <linearGradient id="${cyanGrad}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="60%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#0284c7"/>
    </linearGradient>
    <linearGradient id="${textGrad}" x1="56" y1="10" x2="145" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="55%" stop-color="#e2e8f0"/>
      <stop offset="100%" stop-color="#94a3b8"/>
    </linearGradient>
  </defs>
  <g>
    <g stroke="url(#${metalGrad})" stroke-width="2.8" stroke-linecap="round">
      <line x1="24" y1="3" x2="24" y2="6.8"/>
      <line x1="24" y1="41.2" x2="24" y2="45"/>
      <line x1="3" y1="24" x2="6.8" y2="24"/>
      <line x1="41.2" y1="24" x2="45" y2="24"/>
      <line x1="9.1" y1="9.1" x2="11.8" y2="11.8"/>
      <line x1="36.2" y1="36.2" x2="38.9" y2="38.9"/>
      <line x1="38.9" y1="9.1" x2="36.2" y2="11.8"/>
      <line x1="11.8" y1="36.2" x2="9.1" y2="38.9"/>
    </g>
    <circle cx="24" cy="24" r="17.5" fill="#0b1121" stroke="url(#${metalGrad})" stroke-width="2.6"/>
    <path d="M31.2 16.8C29.4 14.7 26.8 13.4 24 13.4C18.1 13.4 13.4 18.1 13.4 24C13.4 29.9 18.1 34.6 24 34.6C26.9 34.6 29.5 33.2 31.3 31.1" stroke="url(#${cyanGrad})" stroke-width="4.6" stroke-linecap="round"/>
    <circle cx="33.2" cy="24" r="1.6" fill="#38bdf8"/>
  </g>
  <text x="56" y="32" font-family="'Poppins', sans-serif" font-size="22.5" font-weight="800" letter-spacing="1.2">
    <tspan fill="url(#${textGrad})">CROMO</tspan><tspan fill="#0ea5e9">FORTE</tspan>
  </text>
</svg>`;
}
