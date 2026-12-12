import { SITE_CONFIG } from '../../../config/site.js';
import type { RenderedViteAssets } from '../assets.js';
import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

function buildLocalBusinessJsonLd(ctx: HomeRenderContext): string {
  const { company, canonicalUrl, ogImageUrl, props } = ctx;

  const offerCatalog = props.services.map((service) => ({
    '@type': 'Offer',
    itemOffered: {
      '@type': 'Service',
      name: service.title,
      description: service.description,
      areaServed: ['Salvador - BA', 'Bahia', 'Brasil'],
    },
  }));

  const jsonLdObj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'Cromoforte',
    description: SITE_CONFIG.description,
    url: canonicalUrl,
    image: ogImageUrl,
    telephone: company.isWhatsappConfigured ? `+${company.whatsappE164}` : company.phoneDisplay,
    areaServed: [
      { '@type': 'City', name: 'Salvador' },
      { '@type': 'State', name: 'Bahia' },
      { '@type': 'Country', name: 'Brasil' },
    ],
    knowsAbout: [
      'Cromagem em Salvador',
      'Galvanoplastia em Salvador e Bahia',
      'Cromagem Decorativa Automotiva',
      'Cromo Duro Industrial',
      'Restauração e Recuperação de Peças Metálicas',
    ],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Salvador',
      addressRegion: 'BA',
      addressCountry: 'BR',
      ...(company.isAddressConfigured ? { streetAddress: company.address } : {}),
    },
    ...(offerCatalog.length > 0
      ? {
          hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: 'Serviços de Cromagem e Galvanoplastia Cromoforte',
            itemListElement: offerCatalog,
          },
        }
      : {}),
    ...(company.isEmailConfigured ? { email: company.email } : {}),
    ...(company.isBusinessHoursConfigured ? { openingHours: company.businessHours } : {}),
  };

  return JSON.stringify(jsonLdObj).replaceAll('<', '\\u003c');
}

export function renderHomeHead(ctx: HomeRenderContext, assets: RenderedViteAssets): string {
  const jsonLdHtml = buildLocalBusinessJsonLd(ctx);

  return `<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(SITE_CONFIG.pageTitle)}</title>
  <meta name="description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta name="theme-color" content="#07090d">
  <link rel="canonical" href="${escapeHtml(ctx.canonicalUrl)}">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Cromoforte">
  <meta property="og:title" content="${escapeHtml(SITE_CONFIG.pageTitle)}">
  <meta property="og:description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta property="og:url" content="${escapeHtml(ctx.canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(ctx.ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Cromoforte — Cromagem em Salvador e Galvanoplastia na Bahia">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(SITE_CONFIG.pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta name="twitter:image" content="${escapeHtml(ctx.ogImageUrl)}">

  <!-- PWA & Icons -->
  <link rel="manifest" href="/manifest.webmanifest?v=2">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2">
  <link rel="icon" type="image/png" sizes="64x64" href="/images/favicon-64.png">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=2">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=2">
  <link rel="shortcut icon" href="/favicon.ico?v=2">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=2">

  <!-- Google Fonts: Archivo (titulos) + Inter (corpo), apenas pesos usados -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">

  <!-- Schema.org LocalBusiness -->
  <script type="application/ld+json">${jsonLdHtml}</script>

  ${assets.stylesHtml}
  ${assets.preloadsHtml}
</head>`;
}
