import { SITE_CONFIG } from '../../config/site.js';
import { createProceduralPlateSvgDataUri } from '../../db/seed.js';
import {
  CUSTOMER_SEGMENTS,
  DIFERENCIAIS_CROMOFORTE,
  FAQ_ITEMS,
  NATIONAL_SHIPPING_STEPS,
  PART_CONDITIONS,
  POST_CHROME_CARE_RULES,
  SUBSTRATE_MATERIALS,
  VEHICLE_TYPES,
} from '../../shared/constants.js';
import type {
  PublicBeforeAfterDto,
  PublicCategoryDto,
  PublicCompanyProfileDto,
  PublicGalleryItemDto,
  PublicServiceDto,
  PublicTestimonialDto,
} from '../../shared/types.js';
import { renderViteAssetTags } from './assets.js';
import { GALLERY_FALLBACK_SVG, escapeHtml, renderLogo } from './logo.js';

export interface HomeViewProps {
  readonly csrfToken: string;
  readonly company: PublicCompanyProfileDto;
  readonly services: readonly PublicServiceDto[];
  readonly categories: readonly PublicCategoryDto[];
  readonly galleryItems: readonly PublicGalleryItemDto[];
  readonly beforeAfterItems: readonly PublicBeforeAfterDto[];
  readonly testimonials: readonly PublicTestimonialDto[];
}

export function renderHomePage(props: HomeViewProps): string {
  const { stylesHtml, preloadsHtml, scriptsHtml } = renderViteAssetTags('src/client/main.ts');
  const company = props.company;
  const canonicalBase = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
  const canonicalUrl = `${canonicalBase}/`;
  const ogImageUrl = `${canonicalBase}/images/og-cromoforte.jpg`;

  const whatsappHref = company.isWhatsappConfigured
    ? `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(company.defaultWhatsappMessage)}`
    : '#simulador';

  const shippingWhatsappMsg =
    'Olá! Estou em outra cidade e gostaria de fazer a pré-avaliação por foto para enviar uma peça à Cromoforte (Salvador - BA).';
  const shippingWhatsappHref = company.isWhatsappConfigured
    ? `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(shippingWhatsappMsg)}`
    : '#simulador';

  // Schema.org LocalBusiness real (sem dados inventados)
  const jsonLdObj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: 'Cromoforte',
    description: SITE_CONFIG.description,
    url: canonicalUrl,
    image: ogImageUrl,
    telephone: company.isWhatsappConfigured ? `+${company.whatsappE164}` : company.phoneDisplay,
    areaServed: ['Salvador', 'Bahia', 'Brasil'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Salvador',
      addressRegion: 'BA',
      addressCountry: 'BR',
      ...(company.isAddressConfigured ? { streetAddress: company.address } : {}),
    },
    ...(company.isEmailConfigured ? { email: company.email } : {}),
    ...(company.isBusinessHoursConfigured ? { openingHours: company.businessHours } : {}),
  };
  const jsonLdHtml = JSON.stringify(jsonLdObj).replaceAll('<', '\\u003c');

  // 1. Cards de Servicos
  const servicesHtml = props.services
    .map((servico) => {
      const featuredClass = servico.isFeatured ? ' service-card--featured' : '';
      const badgeHtml = servico.isFeatured
        ? '<span class="service-badge">Destaque Industrial</span>'
        : '';
      const titulo = escapeHtml(servico.title);
      const descricao = escapeHtml(servico.description);
      const icone = escapeHtml(servico.iconName);

      return `<article class="service-card${featuredClass}" data-reveal="fade-up">
        ${badgeHtml}
        <div class="service-icon" aria-hidden="true">
          <i data-lucide="${icone}"></i>
        </div>
        <h3 class="service-title">${titulo}</h3>
        <p class="service-description">${descricao}</p>
        <button type="button" class="service-cta" data-select-service="${titulo}">
          <span>Simular este serviço</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </button>
      </article>`;
    })
    .join('\n');

  // 2. Matriz de Compatibilidade de Materiais (exclui a opcao "nao_sei" da vitrine, mantendo no select)
  const materialsMatrixHtml = SUBSTRATE_MATERIALS.filter((m) => m.value !== 'nao_sei')
    .map((mat) => {
      const badgeVariant =
        mat.compatibilityBadge.includes('Direta') || mat.compatibilityBadge.includes('Nobre')
          ? 'material-badge--direct'
          : mat.compatibilityBadge.includes('Especial')
            ? 'material-badge--special'
            : 'material-badge--review';

      return `<article class="material-card" data-reveal="fade-up">
        <div class="material-card-head">
          <h3 class="material-title">${escapeHtml(mat.label)}</h3>
          <span class="material-badge ${badgeVariant}">${escapeHtml(mat.compatibilityBadge)}</span>
        </div>
        <p class="material-note">${escapeHtml(mat.technicalNote)}</p>
        <button
          type="button"
          class="service-cta"
          data-select-material="${escapeHtml(mat.value)}"
        >
          <span>Orçar peça neste material</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </button>
      </article>`;
    })
    .join('\n');

  // 3. Comparador Antes e Depois
  const firstBa = props.beforeAfterItems[0];
  const defaultBeforeFallback = createProceduralPlateSvgDataUri('before', 'PEÇA METÁLICA');
  const defaultAfterFallback = createProceduralPlateSvgDataUri('after', 'PEÇA METÁLICA');

  const baTabsHtml = props.beforeAfterItems
    .map((item, idx) => {
      const isActive = idx === 0;
      const fbBefore = escapeHtml(
        createProceduralPlateSvgDataUri('before', item.title.toUpperCase())
      );
      const fbAfter = escapeHtml(
        createProceduralPlateSvgDataUri('after', item.title.toUpperCase())
      );
      const beforeSrc = escapeHtml(
        item.beforeImagePath || createProceduralPlateSvgDataUri('before', item.title.toUpperCase())
      );
      const afterSrc = escapeHtml(
        item.afterImagePath || createProceduralPlateSvgDataUri('after', item.title.toUpperCase())
      );

      return `<button
        type="button"
        role="tab"
        aria-selected="${isActive}"
        class="ba-tab${isActive ? ' is-active' : ''}"
        data-ba-case="${item.id}"
        data-title="${escapeHtml(item.title)}"
        data-category="${escapeHtml(item.categoryLabel)}"
        data-description="${escapeHtml(item.description)}"
        data-before="${beforeSrc}"
        data-after="${afterSrc}"
        data-fallback-before="${fbBefore}"
        data-fallback-after="${fbAfter}"
      >${escapeHtml(item.title)}</button>`;
    })
    .join('\n');

  const initialBeforeSrc = escapeHtml(firstBa?.beforeImagePath || defaultBeforeFallback);
  const initialAfterSrc = escapeHtml(firstBa?.afterImagePath || defaultAfterFallback);
  const initialBaTitle = escapeHtml(firstBa?.title || 'Restauração Metalúrgica Cromoforte');
  const initialBaCategory = escapeHtml(firstBa?.categoryLabel || 'Comparativo Técnico');
  const initialBaDesc = escapeHtml(
    firstBa?.description ||
      'Arraste o controle central para comparar a superfície oxidada antes do banho e o acabamento cromado final.'
  );

  // 4. Galeria e Filtros
  const categoryChipsHtml = props.categories
    .map(
      (cat) => `<button
        type="button"
        class="filter-chip"
        data-gallery-filter="${escapeHtml(cat.slug)}"
        aria-pressed="false"
      >${escapeHtml(cat.name)}</button>`
    )
    .join('\n');

  const escapedFallback = escapeHtml(GALLERY_FALLBACK_SVG);

  const galleryCardsHtml = props.galleryItems
    .map((item) => {
      const titulo = escapeHtml(item.title);
      const categoria = escapeHtml(item.categoryName);
      const catSlug = escapeHtml(item.categorySlug);
      const servicoTitulo = escapeHtml(item.serviceTitle || '');
      const descricao = escapeHtml(item.description);
      const imagem = escapeHtml(item.imagePath);
      const altText = escapeHtml(item.altText);

      return `<button
        type="button"
        class="gallery-card"
        data-reveal="scale"
        data-id="${item.id}"
        data-title="${titulo}"
        data-category="${categoria}"
        data-category-slug="${catSlug}"
        data-service-title="${servicoTitulo}"
        data-description="${descricao}"
        data-image="${imagem}"
        data-fallback="${escapedFallback}"
        aria-label="Ampliar projeto: ${titulo}"
      >
        <img
          src="${imagem}"
          alt="${altText}"
          width="800"
          height="600"
          loading="lazy"
          decoding="async"
        >
        <span class="gallery-overlay">
          <span class="gallery-zoom" aria-hidden="true">
            <i data-lucide="zoom-in"></i>
          </span>
          <span class="gallery-category">${categoria}</span>
          <span class="gallery-title">${titulo}</span>
        </span>
      </button>`;
    })
    .join('\n');

  // 5. Fluxo Envio Nacional (Correios e Transportadoras)
  const shippingStepsHtml = NATIONAL_SHIPPING_STEPS.map(
    (item) => `<article class="shipping-step-card" data-reveal="fade-up">
      <div class="shipping-step-top">
        <span class="shipping-step-num">${escapeHtml(item.step)}</span>
        <span class="shipping-step-icon" aria-hidden="true">
          <i data-lucide="${escapeHtml(item.icon)}"></i>
        </span>
      </div>
      <h3 class="service-title">${escapeHtml(item.title)}</h3>
      <p class="service-description" style="margin-bottom:0">${escapeHtml(item.description)}</p>
    </article>`
  ).join('\n');

  // 6. Sobre e Diferenciais (sem numeros falsos)
  const diferenciaisHtml = DIFERENCIAIS_CROMOFORTE.map(
    (item) => `<li class="differential-item">
        <i data-lucide="check-circle-2" aria-hidden="true"></i>
        <span>${escapeHtml(item)}</span>
      </li>`
  ).join('\n');

  const aboutText =
    company.aboutHistory.length > 0
      ? escapeHtml(company.aboutHistory)
      : 'Sediada em Salvador - BA, a Cromoforte atua com engenharia de superfícies aplicada tanto à restauração estética automotiva quanto ao revestimento técnico industrial. Combinamos preparação metalúrgica rigorosa, controle químico contínuo dos banhos e inspeção individual para entregar brilho espelhado, aderência firme e proteção duradoura.';

  const experiencePillarHtml =
    company.yearsExperienceLabel.length > 0
      ? `<div class="stat-card">
          <span class="stat-value">${escapeHtml(company.yearsExperienceLabel)}</span>
          <span class="stat-label">Trajetória e Experiência</span>
        </div>`
      : `<div class="stat-card">
          <span class="stat-value">B2C &amp; B2B</span>
          <span class="stat-label">Restauração Automotiva e Cromo Duro Industrial</span>
        </div>`;

  // 7. Depoimentos Reais e Google (renderiza somente quando houver dados reais)
  const hasRealTestimonials = props.testimonials.length > 0;
  const hasGoogleUrl = company.googleReviewsUrl.length > 0;

  const testimonialsSectionHtml =
    hasRealTestimonials || hasGoogleUrl
      ? `<section id="avaliacoes" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">PROVA SOCIAL VERIFICADA</span>
          <h2 class="section-title">Avaliações de Clientes</h2>
          <p class="section-subtitle">
            Relatos reais de proprietários, restauradores e empresas atendidos pela Cromoforte.
          </p>
        </div>

        ${
          hasGoogleUrl
            ? `<div class="google-review-banner" data-reveal="fade-up">
            <div class="google-review-info">
              <span class="google-review-stars" aria-hidden="true">★★★★★</span>
              <div>
                <strong>Perfil Oficial no Google</strong>
                <span>${
                  company.googleRatingLabel
                    ? escapeHtml(company.googleRatingLabel)
                    : 'Confira avaliações públicas verificadas no Google Maps'
                }</span>
              </div>
            </div>
            <a
              href="${escapeHtml(company.googleReviewsUrl)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn--secondary btn--sm"
            >
              <span>Ver no Google</span>
              <i data-lucide="external-link" aria-hidden="true"></i>
            </a>
          </div>`
            : ''
        }

        ${
          hasRealTestimonials
            ? `<div class="testimonials-grid">
            ${props.testimonials
              .map((t) => {
                const stars = '★'.repeat(Math.max(1, Math.min(5, t.rating)));
                const subtitleParts = [t.partOrVehicle, t.serviceTitle, t.customerRoleOrCity]
                  .map((s) => s.trim())
                  .filter(Boolean);
                return `<article class="testimonial-card" data-reveal="fade-up">
                  <div class="testimonial-stars" aria-label="Nota ${t.rating} de 5">${stars}</div>
                  <blockquote class="testimonial-quote">“${escapeHtml(t.quoteText)}”</blockquote>
                  <div class="testimonial-author">
                    <strong>${escapeHtml(t.customerName)}</strong>
                    <span>${escapeHtml(subtitleParts.join(' • '))}</span>
                  </div>
                </article>`;
              })
              .join('\n')}
          </div>`
            : ''
        }
      </div>
    </section>`
      : '';

  // 8. Opcoes do Simulador
  const segmentRadiosHtml = CUSTOMER_SEGMENTS.map(
    (seg, idx) => `<label class="segment-pill${idx === 0 ? ' is-selected' : ''}">
      <input
        type="radio"
        name="customerSegment"
        value="${escapeHtml(seg.value)}"
        ${idx === 0 ? 'checked' : ''}
      >
      <span>${escapeHtml(seg.label)}</span>
    </label>`
  ).join('\n');

  const vehicleOptionsHtml = VEHICLE_TYPES.map(
    (v) => `<option value="${escapeHtml(v.value)}">${escapeHtml(v.label)}</option>`
  ).join('\n');

  const materialOptionsHtml = SUBSTRATE_MATERIALS.map(
    (m) =>
      `<option value="${escapeHtml(m.value)}" data-note="${escapeHtml(m.technicalNote)}" data-badge="${escapeHtml(m.compatibilityBadge)}">${escapeHtml(m.label)}</option>`
  ).join('\n');

  const conditionOptionsHtml = PART_CONDITIONS.map(
    (c) => `<option value="${escapeHtml(c.value)}">${escapeHtml(c.label)}</option>`
  ).join('\n');

  const conditionVisualCardsHtml = PART_CONDITIONS.map(
    (c, idx) => `<button
      type="button"
      class="condition-guide-card"
      data-pick-condition="${escapeHtml(c.value)}"
      aria-pressed="false"
    >
      <span class="condition-guide-step">Nível ${idx + 1}</span>
      <strong class="condition-guide-title">${escapeHtml(c.visualTitle)}</strong>
      <span class="condition-guide-desc">${escapeHtml(c.visualGuide)}</span>
    </button>`
  ).join('\n');

  const serviceOptionsHtml = props.services
    .map((s) => {
      const t = escapeHtml(s.title);
      return `<option value="${t}">${t}</option>`;
    })
    .join('\n');

  // 9. Manual Pos-Cromagem (tambem acessivel na secao de rastreio)
  const careRulesHtml = POST_CHROME_CARE_RULES.map(
    (rule) => `<div class="care-rule-item">
      <strong>${escapeHtml(rule.title)}</strong>
      <p>${escapeHtml(rule.detail)}</p>
    </div>`
  ).join('\n');

  // 10. FAQ Interativo
  const faqItemsHtml = FAQ_ITEMS.map(
    (faq, idx) => `<details class="faq-item" ${idx === 0 ? 'open' : ''} data-reveal="fade-up">
      <summary class="faq-question">
        <span>${escapeHtml(faq.question)}</span>
        <i data-lucide="chevron-down" aria-hidden="true"></i>
      </summary>
      <div class="faq-answer">
        <p>${escapeHtml(faq.answer)}</p>
      </div>
    </details>`
  ).join('\n');

  // 11. Informacoes de Contato Limpas (sem expor nomes de variaveis internas ao cliente)
  const locationDisplayHtml = company.isAddressConfigured
    ? `<span class="contact-info-value">${escapeHtml(company.address)} — ${escapeHtml(company.cityRegion)}</span>`
    : `<span class="contact-info-value">${escapeHtml(company.cityRegion)} <small class="contact-subnote">Recebimento presencial sob agendamento e despacho nacional via Correios/transportadora</small></span>`;

  const phoneValueHtml = company.isWhatsappConfigured
    ? `<a href="${escapeHtml(whatsappHref)}" target="_blank" rel="noopener noreferrer" class="contact-info-value contact-info-value--highlight">${escapeHtml(company.phoneDisplay)} (Telefone e WhatsApp)</a>`
    : `<span class="contact-info-value">${escapeHtml(company.phoneDisplay)}</span>`;

  const emailItemHtml = company.isEmailConfigured
    ? `<li class="contact-info-item">
        <span class="contact-icon-box" aria-hidden="true">
          <i data-lucide="mail"></i>
        </span>
        <div>
          <span class="contact-info-label">E-mail Corporativo</span>
          <a href="mailto:${escapeHtml(company.email)}" class="contact-info-value">${escapeHtml(company.email)}</a>
        </div>
      </li>`
    : `<li class="contact-info-item">
        <span class="contact-icon-box" aria-hidden="true">
          <i data-lucide="file-text"></i>
        </span>
        <div>
          <span class="contact-info-label">Triagem Técnica Online</span>
          <a href="#simulador" class="contact-info-value">Envie fotos e medidas direto pelo Simulador de Orçamento</a>
        </div>
      </li>`;

  const hoursValueHtml = company.isBusinessHoursConfigured
    ? `<span class="contact-info-value">${escapeHtml(company.businessHours)}</span>`
    : `<span class="contact-info-value">Atendimento comercial via WhatsApp ${escapeHtml(company.phoneDisplay)}</span>`;

  const floatingWhatsappHtml = company.isWhatsappConfigured
    ? `<a
    href="${escapeHtml(whatsappHref)}"
    class="whatsapp-float"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Falar com a Cromoforte no WhatsApp ${escapeHtml(company.phoneDisplay)}"
  >
    <i data-lucide="message-circle" aria-hidden="true"></i>
    <span class="whatsapp-tooltip">WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
  </a>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(SITE_CONFIG.pageTitle)}</title>
  <meta name="description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta name="theme-color" content="#08090c">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Cromoforte">
  <meta property="og:title" content="${escapeHtml(SITE_CONFIG.pageTitle)}">
  <meta property="og:description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Cromoforte — Cromagem Automotiva e Cromo Duro Industrial em Salvador - BA">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(SITE_CONFIG.pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">

  <!-- PWA & Icons -->
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" type="image/png" href="/images/favicon-64.png">
  <link rel="apple-touch-icon" href="/icons/icon-192.png">

  <!-- Google Fonts: Poppins -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">

  <!-- Schema.org LocalBusiness -->
  <script type="application/ld+json">${jsonLdHtml}</script>

  ${stylesHtml}
  ${preloadsHtml}
</head>
<body>
  <a href="#conteudo-principal" class="skip-link">Pular para o conteúdo principal</a>

  <!-- 1. CABECALHO FIXO -->
  <header id="cabecalho">
    <div class="container header-inner">
      <a href="#inicio" class="brand-link" aria-label="Cromoforte - Início">
        ${renderLogo('header', company.logoUrl)}
      </a>

      <nav id="nav-principal" aria-label="Navegação principal">
        <ul class="nav-list">
          <li><a href="#inicio" class="nav-link active">Início</a></li>
          <li><a href="#servicos" class="nav-link">Serviços</a></li>
          <li><a href="#materiais" class="nav-link">Materiais</a></li>
          <li><a href="#portfolio" class="nav-link">Portfólio</a></li>
          <li><a href="#envio-nacional" class="nav-link">Outras Cidades</a></li>
          <li><a href="#simulador" class="nav-link">Orçamento</a></li>
          <li><a href="#rastreio" class="nav-link">Rastreio</a></li>
          <li><a href="#faq" class="nav-link">FAQ</a></li>
          <li><a href="#contato" class="nav-link">Contato</a></li>
        </ul>
      </nav>

      <div class="header-actions">
        <a href="#simulador" class="btn btn--primary btn--sm header-cta">
          <span>Pedir Orçamento</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </a>
        <button
          type="button"
          id="menu-toggle"
          class="menu-toggle"
          aria-expanded="false"
          aria-controls="nav-principal"
          aria-label="Abrir menu de navegação"
        >
          <i data-lucide="menu" class="icon-menu" aria-hidden="true"></i>
          <i data-lucide="x" class="icon-close" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </header>

  <main id="conteudo-principal">
    <!-- 2. HERO SECTION -->
    <section id="inicio">
      <div class="container hero-content" data-reveal="fade-up">
        <div class="hero-emblem">
          ${renderLogo('hero', company.logoUrl)}
        </div>

        <div class="hero-badge">
          <i data-lucide="map-pin" aria-hidden="true"></i>
          <span>${escapeHtml(company.cityRegion)}${company.acceptsNationalShipping ? ' • Recebemos peças via Correios e Transportadoras' : ''}</span>
        </div>

        <h1 class="hero-title">Cromoforte</h1>

        <p class="hero-slogan">${escapeHtml(SITE_CONFIG.slogan)}</p>

        <p class="hero-description">
          Especialistas em <strong>cromagem decorativa espelhada</strong>, <strong>cromo duro industrial</strong> e <strong>recuperação metalúrgica de peças</strong> em aço, inox, latão, cobre, zamac, alumínio e ABS automotivo.
        </p>

        <div class="hero-actions">
          <a href="#simulador" class="btn btn--primary">
            <span>Simular Orçamento com Fotos</span>
            <i data-lucide="arrow-right" aria-hidden="true"></i>
          </a>
          <a
            href="${escapeHtml(whatsappHref)}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn--secondary"
          >
            <i data-lucide="message-circle" aria-hidden="true"></i>
            <span>WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
          </a>
        </div>

        <div class="hero-quick-track">
          <a href="#rastreio" class="hero-track-link">
            <i data-lucide="package-check" aria-hidden="true"></i>
            <span>Já enviou sua peça? Acompanhe seu protocolo CF-XXXX-XXXX</span>
          </a>
        </div>

        <div class="hero-pillars" aria-label="Pilares operacionais da Cromoforte">
          <div class="hero-pillar">
            <strong>Restauração &amp; Custom</strong>
            <span>Carros clássicos, motos, rodas e emblemas</span>
          </div>
          <div class="hero-pillar">
            <strong>Cromo Duro B2B</strong>
            <span>Hastes, cilindros hidráulicos, eixos e moldes</span>
          </div>
          <div class="hero-pillar">
            <strong>Multimateriais</strong>
            <span>Metais ferrosos, nobres, zamac, alumínio e ABS</span>
          </div>
          <div class="hero-pillar">
            <strong>6 Etapas Rastreadas</strong>
            <span>Consulta online transparente com código único</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. NOSSOS SERVICOS -->
    <section id="servicos" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">SOLUÇÕES GALVÂNICAS</span>
          <h2 class="section-title">Serviços Cromoforte</h2>
          <p class="section-subtitle">
            Processos eletroquímicos controlados para estética espelhada automotiva e alta resistência mecânica industrial.
          </p>
        </div>

        <div class="services-grid">
          ${servicesHtml}
        </div>
      </div>
    </section>

    <!-- 4. MATRIZ DE COMPATIBILIDADE DE MATERIAIS -->
    <section id="materiais" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRIAGEM TÉCNICA DE SUBSTRATOS</span>
          <h2 class="section-title">Materiais Compatíveis com Cromagem</h2>
          <p class="section-subtitle">
            Confira como cada material é preparado na Cromoforte antes do banho galvânico e solicite avaliação direta da sua peça.
          </p>
        </div>

        <div class="materials-grid">
          ${materialsMatrixHtml}
        </div>
      </div>
    </section>

    <!-- 5. VITRINE UNIFICADA: ANTES/DEPOIS + GALERIA FILTRAVEL -->
    <section id="portfolio" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRANSFORMAÇÃO METALÚRGICA</span>
          <h2 class="section-title">Antes &amp; Depois e Portfólio</h2>
          <p class="section-subtitle">
            Arraste o comparador para inspecionar a recuperação superficial e filtre os projetos por tipo de veículo ou aplicação industrial.
          </p>
        </div>

        <!-- Bloco A: Comparador Antes e Depois -->
        <div class="ba-wrapper" id="antes-depois" data-reveal="scale">
          <div class="ba-tabs" role="tablist" aria-label="Casos de comparação Antes e Depois">
            ${baTabsHtml}
          </div>

          <div class="ba-card">
            <div
              id="ba-stage"
              class="ba-stage"
              data-default-before="${escapeHtml(defaultBeforeFallback)}"
              data-default-after="${escapeHtml(defaultAfterFallback)}"
            >
              <div class="ba-layer ba-layer--after">
                <img
                  id="ba-img-after"
                  src="${initialAfterSrc}"
                  alt="${initialBaTitle} — Depois da cromagem Cromoforte"
                  width="960"
                  height="600"
                  decoding="async"
                >
              </div>
              <div class="ba-layer ba-layer--before">
                <img
                  id="ba-img-before"
                  src="${initialBeforeSrc}"
                  alt="${initialBaTitle} — Antes da cromagem"
                  width="960"
                  height="600"
                  decoding="async"
                >
              </div>

              <span class="ba-tag ba-tag--before">Antes (Oxidado)</span>
              <span class="ba-tag ba-tag--after">Depois (Cromoforte)</span>

              <div class="ba-divider" aria-hidden="true"></div>
              <button
                type="button"
                id="ba-handle"
                class="ba-handle"
                role="slider"
                aria-label="Controle deslizante de comparação antes e depois"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow="50"
              >
                <i data-lucide="move-horizontal" aria-hidden="true"></i>
              </button>
            </div>

            <div class="ba-meta">
              <div>
                <span id="ba-case-category" class="ba-meta-cat">${initialBaCategory}</span>
                <h3 id="ba-case-title" class="ba-meta-title">${initialBaTitle}</h3>
                <p id="ba-case-desc" class="ba-meta-desc">${initialBaDesc}</p>
              </div>
              <button
                type="button"
                id="ba-quote-similar"
                class="btn btn--secondary btn--sm"
                data-part-ref="${initialBaTitle}"
              >
                <span>Orçar peça semelhante</span>
                <i data-lucide="arrow-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Bloco B: Galeria Filtrável com Busca -->
        <div id="galeria" class="portfolio-gallery-block">
          <div class="gallery-toolbar" data-reveal="fade-up">
            <div class="gallery-filters" role="group" aria-label="Filtrar projetos por categoria">
              <button
                type="button"
                class="filter-chip is-active"
                data-gallery-filter="all"
                aria-pressed="true"
              >Todos</button>
              ${categoryChipsHtml}
            </div>

            <div class="gallery-search-box">
              <i data-lucide="search" aria-hidden="true"></i>
              <label for="gallery-search" class="sr-only">Buscar peça ou categoria</label>
              <input
                type="search"
                id="gallery-search"
                class="gallery-search-input"
                placeholder="Buscar peça, metal ou categoria..."
                autocomplete="off"
              >
            </div>
          </div>

          <p id="gallery-status" class="gallery-status-bar" aria-live="polite">
            ${props.galleryItems.length} projetos exibidos
          </p>

          <div id="gallery-grid" class="gallery-grid">
            ${galleryCardsHtml}
          </div>

          <div id="gallery-empty" class="gallery-empty" hidden>
            <p>Nenhum projeto encontrado para o filtro ou termo pesquisado.</p>
            <button type="button" id="gallery-reset" class="btn btn--secondary btn--sm">
              <i data-lucide="refresh-cw" aria-hidden="true"></i>
              <span>Limpar filtros</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Lightbox com CTA de Orcamento e Compartilhamento -->
      <div
        id="lightbox-modal"
        class="lightbox-modal"
        role="dialog"
        aria-modal="true"
        aria-hidden="true"
        aria-labelledby="lightbox-title"
      >
        <div class="lightbox-dialog">
          <div class="lightbox-media">
            <button type="button" id="lightbox-close" class="lightbox-close" aria-label="Fechar visualização">
              <i data-lucide="x" aria-hidden="true"></i>
            </button>
            <button type="button" id="lightbox-prev" class="lightbox-nav lightbox-nav--prev" aria-label="Projeto anterior">
              <i data-lucide="chevron-left" aria-hidden="true"></i>
            </button>
            <img id="lightbox-img" src="${GALLERY_FALLBACK_SVG}" alt="Projeto Cromoforte">
            <button type="button" id="lightbox-next" class="lightbox-nav lightbox-nav--next" aria-label="Próximo projeto">
              <i data-lucide="chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lightbox-caption">
            <div class="lightbox-caption-text">
              <div class="lightbox-caption-top">
                <span id="lightbox-category" class="lightbox-meta-category"></span>
                <span id="lightbox-counter" class="lightbox-counter">1 / ${props.galleryItems.length}</span>
              </div>
              <h3 id="lightbox-title" class="lightbox-meta-title"></h3>
              <p id="lightbox-desc" class="lightbox-meta-desc"></p>
            </div>
            <div class="lightbox-actions">
              <button type="button" id="lightbox-share-btn" class="btn btn--secondary btn--sm">
                <i data-lucide="share-2" aria-hidden="true"></i>
                <span id="lightbox-share-label">Compartilhar</span>
              </button>
              <button type="button" id="lightbox-quote-btn" class="btn btn--primary btn--sm">
                <span>Orçar peça parecida</span>
                <i data-lucide="arrow-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. FLUXO PARA CLIENTES DE OUTRAS CIDADES (CORREIOS E TRANSPORTADORAS) -->
    <section id="envio-nacional" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">LOGÍSTICA REGIONAL E NACIONAL</span>
          <h2 class="section-title">Envie sua Peça de Qualquer Cidade</h2>
          <p class="section-subtitle">
            Operamos em ${escapeHtml(company.cityRegion)} e recebemos peças automotivas e industriais do interior da Bahia e de todo o Brasil via Correios e transportadoras.
          </p>
        </div>

        <div class="shipping-steps-grid">
          ${shippingStepsHtml}
        </div>

        <div class="shipping-cta-bar" data-reveal="fade-up">
          <div>
            <strong>Está fora de Salvador? Faça a pré-triagem gratuita antes de embalar.</strong>
            <p>Confirmamos a compatibilidade do material por foto para você despachar com segurança.</p>
          </div>
          <div class="shipping-cta-buttons">
            <a href="#simulador" class="btn btn--primary btn--sm">
              <span>Iniciar Triagem Online</span>
              <i data-lucide="arrow-right" aria-hidden="true"></i>
            </a>
            <a
              href="${escapeHtml(shippingWhatsappHref)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn--secondary btn--sm"
            >
              <i data-lucide="message-circle" aria-hidden="true"></i>
              <span>Tirar Dúvida de Envio</span>
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. SOBRE A CROMOFORTE -->
    <section id="sobre" class="section">
      <div class="container about-grid">
        <div class="about-content" data-reveal="fade-up">
          <span class="section-eyebrow">ENGENHARIA DE SUPERFÍCIES</span>
          <h2 class="section-title">Padrão Técnico Cromoforte</h2>
          <p class="about-text">
            ${aboutText}
          </p>

          <ul class="differentials-list">
            ${diferenciaisHtml}
          </ul>

          <a href="#simulador" class="btn btn--primary">
            <span>Solicitar Avaliação Técnica</span>
            <i data-lucide="message-square" aria-hidden="true"></i>
          </a>
        </div>

        <div class="stats-grid" aria-label="Destaques operacionais da Cromoforte" data-reveal="scale">
          ${experiencePillarHtml}
          <div class="stat-card">
            <span class="stat-value">Salvador</span>
            <span class="stat-label">Base física na Bahia + recebimento nacional</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">6 Etapas</span>
            <span class="stat-label">Linha do tempo rastreável pelo cliente</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">100% Real</span>
            <span class="stat-label">Orçamento técnico avaliado sobre a peça</span>
          </div>
        </div>
      </div>
    </section>

    ${testimonialsSectionHtml}

    <!-- 8. SIMULADOR DE ORCAMENTO GUIADO -->
    <section id="simulador" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ORÇAMENTO SEM COMPROMISSO</span>
          <h2 class="section-title">Simulador de Orçamento Guiado</h2>
          <p class="section-subtitle">
            Descreva sua peça, anexe fotos para nossa equipe técnica e gere seu protocolo rastreável com resumo pronto para o WhatsApp ${escapeHtml(company.phoneDisplay)}.
          </p>
        </div>

        <div class="simulator-layout">
          <div class="panel-card" data-reveal="fade-up">
            <div class="notice-banner">
              <i data-lucide="shield-check" aria-hidden="true"></i>
              <p>
                <strong>Transparência Técnica:</strong> Não geramos valores automáticos genéricos. Cada peça passa por análise real de material, área superficial e nível de preparação pela equipe Cromoforte.
              </p>
            </div>

            <form
              id="form-simulador"
              action="/api/quotes"
              method="POST"
              enctype="multipart/form-data"
              novalidate
            >
              <input type="hidden" name="csrf_token" value="${escapeHtml(props.csrfToken)}">

              <div class="hp-field" aria-hidden="true">
                <label for="website_hp">Não preencha este campo</label>
                <input type="text" id="website_hp" name="websiteHp" tabindex="-1" autocomplete="off">
              </div>

              <!-- Seletor B2C vs B2B -->
              <div class="form-group">
                <span class="form-label">Perfil do Atendimento</span>
                <div class="segment-selector" role="radiogroup" aria-label="Perfil do atendimento">
                  ${segmentRadiosHtml}
                </div>
              </div>

              <div id="b2b-extra-row" class="form-group" hidden>
                <label for="companyDocument" class="form-label">Razão Social ou CNPJ (Opcional — Atendimento Industrial)</label>
                <input
                  type="text"
                  id="companyDocument"
                  name="companyDocument"
                  class="form-control"
                  placeholder="Ex.: Metalúrgica Exemplo Ltda — CNPJ 00.000.000/0001-00"
                >
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="vehicleType" class="form-label">Aplicação / Tipo de Veículo</label>
                  <select id="vehicleType" name="vehicleType" class="form-control" required>
                    <option value="" disabled selected>Selecione a aplicação</option>
                    ${vehicleOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="partName" class="form-label">Qual peça deseja cromar?</label>
                  <input
                    type="text"
                    id="partName"
                    name="partName"
                    class="form-control"
                    placeholder="Ex.: Para-choque Opala, Haste hidráulica Ø50mm..."
                    required
                  >
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="substrateMaterial" class="form-label">Material da Peça</label>
                  <select id="substrateMaterial" name="substrateMaterial" class="form-control" required>
                    ${materialOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="servico" class="form-label">Serviço Desejado</label>
                  <select id="servico" name="serviceTitle" class="form-control" required>
                    <option value="" disabled selected>Selecione o serviço</option>
                    ${serviceOptionsHtml}
                    <option value="Outro">Outro / Recomendação Técnica</option>
                  </select>
                </div>
              </div>

              <div id="material-live-tip" class="inline-tech-tip" aria-live="polite">
                <i data-lucide="info" aria-hidden="true"></i>
                <span id="material-live-tip-text">${escapeHtml(SUBSTRATE_MATERIALS[0].technicalNote)}</span>
              </div>

              <!-- Guia Visual de Estado da Peca -->
              <div class="form-group">
                <label for="partCondition" class="form-label">Estado Atual da Peça (clique no cartão correspondente ou selecione abaixo)</label>
                <div class="condition-guide-grid" role="group" aria-label="Guia visual para classificar o estado da peça">
                  ${conditionVisualCardsHtml}
                </div>
                <select id="partCondition" name="partCondition" class="form-control" required>
                  <option value="" disabled selected>Confirme o estado de conservação</option>
                  ${conditionOptionsHtml}
                </select>
              </div>

              <div class="form-group">
                <label for="quote-photos" class="form-label">
                  Fotos da Peça (Recomendado — até 3 fotos JPEG, PNG ou WebP)
                </label>
                <label for="quote-photos" class="upload-dropzone">
                  <i data-lucide="upload" aria-hidden="true"></i>
                  <span>Toque ou clique para anexar fotos da peça</span>
                  <small class="text-muted">Otimização automática para envio rápido no 4G + armazenamento seguro no painel</small>
                </label>
                <input
                  type="file"
                  id="quote-photos"
                  name="photos"
                  class="sr-only"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                >
                <div id="upload-preview-list" class="upload-preview-list" aria-live="polite"></div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="customerName" class="form-label">Seu Nome ou Responsável</label>
                  <input
                    type="text"
                    id="customerName"
                    name="customerName"
                    class="form-control"
                    placeholder="Digite seu nome"
                    autocomplete="name"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="cityState" class="form-label">Cidade / UF</label>
                  <input
                    type="text"
                    id="cityState"
                    name="cityState"
                    class="form-control"
                    placeholder="Ex.: Salvador - BA, Feira de Santana - BA..."
                    value="Salvador - BA"
                    required
                  >
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="customerPhone" class="form-label">Telefone / WhatsApp com DDD</label>
                  <input
                    type="tel"
                    id="customerPhone"
                    name="customerPhone"
                    class="form-control"
                    placeholder="(71) 99999-9999"
                    autocomplete="tel"
                    maxlength="15"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="customerEmail" class="form-label">E-mail (Opcional — usado também para consulta do pedido)</label>
                  <input
                    type="email"
                    id="customerEmail"
                    name="customerEmail"
                    class="form-control"
                    placeholder="voce@email.com (opcional)"
                    autocomplete="email"
                  >
                </div>
              </div>

              <div class="form-group">
                <label for="notes" class="form-label">Medidas Aproximadas e Observações</label>
                <textarea
                  id="notes"
                  name="notes"
                  class="form-control"
                  rows="3"
                  placeholder="Informe comprimento/diâmetro aproximado, quantidade de peças, se já possui cromo antigo ou necessidade de tolerância dimensional"
                  required
                ></textarea>
              </div>

              <div id="simulator-feedback" class="form-feedback" role="alert" aria-live="polite"></div>

              <button type="submit" id="btn-submit-quote" class="btn btn--primary btn--full">
                <span class="btn-spinner" aria-hidden="true"></span>
                <i data-lucide="send" class="btn-icon-send" aria-hidden="true"></i>
                <span id="btn-submit-quote-label">Registrar Pedido e Abrir Resumo no WhatsApp</span>
              </button>
            </form>
          </div>

          <aside class="simulator-aside" data-reveal="fade-up" aria-label="Orientações para um orçamento rápido">
            <div class="panel-card">
              <h3 class="service-title">Como agilizar sua avaliação</h3>
              <p class="about-text" style="margin-bottom:1.35rem">
                Seu pedido fica salvo com fotos no sistema da Cromoforte e já prepara a mensagem técnica completa para o WhatsApp <strong>${escapeHtml(company.phoneDisplay)}</strong>.
              </p>
              <ul class="contact-info-list">
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="image"></i></span>
                  <div>
                    <span class="contact-info-label">1. Fotos nítidas</span>
                    <span class="contact-info-value">Fotografe a peça inteira e aproxime onde houver ferrugem, furos ou desgaste.</span>
                  </div>
                </li>
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="sliders-horizontal"></i></span>
                  <div>
                    <span class="contact-info-label">2. Medidas aproximadas</span>
                    <span class="contact-info-value">Comprimento e largura (ou diâmetro/curso em cilindros industriais) aceleram o cálculo de cuba.</span>
                  </div>
                </li>
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="package-check"></i></span>
                  <div>
                    <span class="contact-info-label">3. Protocolo CF-XXXX-XXXX</span>
                    <span class="contact-info-value">Acompanhe da chegada em bancada até a liberação para retirada ou despacho.</span>
                  </div>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>

    <!-- 9. ACOMPANHAMENTO DE PEDIDOS + MANUAL POS-CROMAGEM -->
    <section id="rastreio" class="section">
      <div class="container tracker-container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ACOMPANHAMENTO PROTEGIDO</span>
          <h2 class="section-title">Consulte o Status do seu Serviço</h2>
          <p class="section-subtitle">
            Digite seu código único <strong>CF-XXXX-XXXX</strong> e confirme os 4 últimos dígitos do seu telefone (ou e-mail) para visualizar a linha do tempo da peça.
          </p>
        </div>

        <div class="panel-card" data-reveal="scale">
          <form id="form-rastreio" class="tracker-form" action="/api/orders/track" method="POST" novalidate>
            <div class="form-group" style="margin-bottom:0">
              <label for="track-code" class="form-label">Código do Protocolo</label>
              <input
                type="text"
                id="track-code"
                name="trackingCode"
                class="form-control"
                placeholder="CF-XXXX-XXXX"
                maxlength="12"
                autocomplete="off"
                required
              >
            </div>

            <div class="form-group" style="margin-bottom:0">
              <label for="track-verifier" class="form-label">4 últimos dígitos do tel. ou e-mail</label>
              <input
                type="text"
                id="track-verifier"
                name="verifier"
                class="form-control"
                placeholder="Ex.: 2674 ou voce@email.com"
                autocomplete="off"
                required
              >
            </div>

            <button type="submit" id="btn-track-submit" class="btn btn--primary">
              <span class="btn-spinner" aria-hidden="true"></span>
              <i data-lucide="search" class="btn-icon-send" aria-hidden="true"></i>
              <span>Consultar</span>
            </button>
          </form>

          <div id="tracker-feedback" class="form-feedback" style="margin-top:1.15rem;margin-bottom:0" role="alert" aria-live="polite"></div>

          <div id="tracker-result" class="tracker-result" hidden aria-live="polite"></div>

          <!-- Guia Permanente de Conservacao Pos-Cromagem e Garantia -->
          <details id="care-warranty-panel" class="care-warranty-details">
            <summary class="care-warranty-summary">
              <span class="care-warranty-summary-left">
                <i data-lucide="droplets" aria-hidden="true"></i>
                <span>Manual de Cuidados Pós-Cromagem, Proteção contra Maresia e Termos de Garantia</span>
              </span>
              <i data-lucide="chevron-down" aria-hidden="true"></i>
            </summary>
            <div class="care-rules-grid">
              ${careRulesHtml}
            </div>
          </details>
        </div>
      </div>
    </section>

    <!-- 10. PERGUNTAS FREQUENTES (FAQ) -->
    <section id="faq" class="section section--darker">
      <div class="container faq-container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">DÚVIDAS TÉCNICAS</span>
          <h2 class="section-title">Perguntas Frequentes</h2>
          <p class="section-subtitle">
            Orientações práticas sobre materiais, cromo duro vs. decorativo, envio de outras cidades e conservação.
          </p>
        </div>

        <div class="faq-list">
          ${faqItemsHtml}
        </div>
      </div>
    </section>

    <!-- 11. CONTATO INSTITUCIONAL -->
    <section id="contato" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ATENDIMENTO DIRETO</span>
          <h2 class="section-title">Fale com a Cromoforte</h2>
          <p class="section-subtitle">
            Canais oficiais para envio de peças automotivas, cotações industriais e agendamento em ${escapeHtml(company.cityRegion)}.
          </p>
        </div>

        <div class="contact-grid" data-reveal="fade-up">
          <div class="panel-card">
            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="phone"></i>
                </span>
                <div>
                  <span class="contact-info-label">Telefone &amp; WhatsApp Oficial</span>
                  ${phoneValueHtml}
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="map-pin"></i>
                </span>
                <div>
                  <span class="contact-info-label">Localização &amp; Recebimento</span>
                  ${locationDisplayHtml}
                </div>
              </li>
            </ul>
          </div>

          <div class="panel-card">
            <ul class="contact-info-list">
              ${emailItemHtml}

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="clock"></i>
                </span>
                <div>
                  <span class="contact-info-label">Atendimento</span>
                  ${hoursValueHtml}
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- 12. RODAPE UNICO CONSISTENTE -->
  <footer>
    <div class="container footer-inner">
      <div class="footer-brand">
        ${renderLogo('footer', company.logoUrl)}
        <span class="footer-slogan">${escapeHtml(company.cityRegion)} • WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
      </div>

      <p class="footer-copy">© ${SITE_CONFIG.copyrightYear} Cromoforte. Todos os direitos reservados.</p>

      <nav class="footer-links" aria-label="Links rápidos do rodapé">
        <a href="#servicos">Serviços</a>
        <a href="#materiais">Materiais</a>
        <a href="#portfolio">Portfólio</a>
        <a href="#envio-nacional">Outras Cidades</a>
        <a href="#simulador">Orçamento</a>
        <a href="#rastreio">Rastreio</a>
      </nav>
    </div>
  </footer>

  ${floatingWhatsappHtml}

  ${scriptsHtml}
</body>
</html>`;
}
