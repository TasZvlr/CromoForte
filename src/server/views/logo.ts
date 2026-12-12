import { randomBytes } from 'node:crypto';
import { SITE_CONFIG } from '../../config/site.js';

export type LogoVariant = 'header' | 'hero' | 'footer' | 'admin';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Renderiza a marca da Cromoforte (imagem oficial quando enviada ou marca vetorial provisoria limpa).
 */
export function renderLogo(variant: LogoVariant = 'header', customLogoUrl?: string): string {
  const imgPath = customLogoUrl?.trim() || SITE_CONFIG.logoImagePath.trim();
  if (imgPath !== '') {
    const isDefaultOfficialLogo = imgPath === '/images/logo-cromoforte.jpg';
    const resolvedPath = isDefaultOfficialLogo
      ? variant === 'hero'
        ? '/images/logo-cromoforte-hero.jpg'
        : '/images/logo-cromoforte-sm.jpg'
      : imgPath;
    const src = escapeHtml(resolvedPath);
    if (variant === 'hero') {
      return `<img src="${src}" alt="Cromoforte" width="164" height="164" fetchpriority="high" class="brand-logo-img brand-logo-img--hero" loading="eager" decoding="async">`;
    }
    const dim = variant === 'header' ? 44 : 40;
    const loading = variant === 'footer' ? 'lazy' : 'eager';
    return `<span class="brand-lockup brand-lockup--${variant}">
      <img src="${src}" alt="Cromoforte" width="${dim}" height="${dim}" class="brand-logo-img brand-logo-img--${variant}" loading="${loading}" decoding="async">
      <span class="brand-wordmark brand-name" aria-hidden="true"><span class="brand-wordmark-main">Cromo</span><span class="brand-wordmark-accent">forte</span></span>
    </span>`;
  }

  const uid = `cf_${randomBytes(4).toString('hex')}`;
  const metalGrad = `${uid}_metal`;
  const ringGrad = `${uid}_ring`;
  const cyanGrad = `${uid}_cyan`;
  const textGrad = `${uid}_text`;

  if (variant === 'hero') {
    return `<svg class="brand-logo-svg brand-logo-svg--hero" viewBox="0 0 112 112" width="92" height="92" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cromoforte">
  <defs>
    <linearGradient id="${metalGrad}" x1="12" y1="10" x2="100" y2="102" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="45%" stop-color="#d4d4d8"/>
      <stop offset="100%" stop-color="#71717a"/>
    </linearGradient>
    <linearGradient id="${ringGrad}" x1="18" y1="18" x2="94" y2="94" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f4f4f5"/>
      <stop offset="55%" stop-color="#a1a1aa"/>
      <stop offset="100%" stop-color="#3f3f46"/>
    </linearGradient>
    <linearGradient id="${cyanGrad}" x1="32" y1="26" x2="84" y2="86" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="55%" stop-color="#06b6d4"/>
      <stop offset="100%" stop-color="#0891b2"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="96" height="96" rx="26" fill="#0c0e13" stroke="url(#${ringGrad})" stroke-width="1.8"/>
  <circle cx="56" cy="56" r="35" stroke="url(#${metalGrad})" stroke-width="4.5"/>
  <path d="M71.5 40.5C67.6 35.9 62.1 33 56 33C43.3 33 33 43.3 33 56C33 68.7 43.3 79 56 79C62.3 79 68 76 71.8 71.2" stroke="url(#${cyanGrad})" stroke-width="9.5" stroke-linecap="round"/>
  <path d="M68.8 42.6C65.6 38.8 61.1 36.4 56 36.4C45.2 36.4 36.4 45.2 36.4 56" stroke="#a5f3fc" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.8"/>
  <circle cx="75" cy="56" r="3" fill="#22d3ee"/>
</svg>`;
  }

  const width = variant === 'footer' || variant === 'admin' ? '188' : '206';
  const height = variant === 'footer' || variant === 'admin' ? '38' : '42';

  return `<svg class="brand-logo-svg brand-logo-svg--${variant}" viewBox="0 0 252 48" width="${width}" height="${height}" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cromoforte">
  <defs>
    <linearGradient id="${metalGrad}" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="50%" stop-color="#d4d4d8"/>
      <stop offset="100%" stop-color="#71717a"/>
    </linearGradient>
    <linearGradient id="${cyanGrad}" x1="12" y1="10" x2="36" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="60%" stop-color="#06b6d4"/>
      <stop offset="100%" stop-color="#0891b2"/>
    </linearGradient>
    <linearGradient id="${textGrad}" x1="54" y1="10" x2="150" y2="38" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="55%" stop-color="#e4e4e7"/>
      <stop offset="100%" stop-color="#a1a1aa"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="40" height="40" rx="11" fill="#0c0e13" stroke="url(#${metalGrad})" stroke-width="2"/>
  <path d="M31.2 16.8C29.4 14.7 26.8 13.4 24 13.4C18.1 13.4 13.4 18.1 13.4 24C13.4 29.9 18.1 34.6 24 34.6C26.9 34.6 29.5 33.2 31.3 31.1" stroke="url(#${cyanGrad})" stroke-width="4.8" stroke-linecap="round"/>
  <circle cx="33.5" cy="24" r="1.7" fill="#22d3ee"/>
  <text x="54" y="31.5" font-family="'Archivo', sans-serif" font-size="21.5" font-weight="800" letter-spacing="0.6">
    <tspan fill="url(#${textGrad})">Cromo</tspan><tspan fill="#22d3ee">forte</tspan>
  </text>
</svg>`;
}

export const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='15' fill='%230c0e13' stroke='%2352525b' stroke-width='2'/%3E%3Ccircle cx='32' cy='32' r='20' fill='none' stroke='%23d4d4d8' stroke-width='3.5'/%3E%3Cpath d='M41.5 22.5A13.5 13.5 0 1 0 41.5 41.5' fill='none' stroke='%2306b6d4' stroke-width='6.5' stroke-linecap='round'/%3E%3C/svg%3E";

export const GALLERY_FALLBACK_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23090b10'/%3E%3Cstop offset='100%25' stop-color='%23181c26'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='600' fill='url(%23g)'/%3E%3Ccircle cx='400' cy='265' r='62' fill='none' stroke='%2306b6d4' stroke-width='9' stroke-dasharray='250 65' stroke-linecap='round'/%3E%3Ctext x='400' y='385' text-anchor='middle' fill='%23a1a1aa' font-family='sans-serif' font-size='25' font-weight='700' letter-spacing='3'%3ECromoforte%3C/text%3E%3C/svg%3E";
