import { SITE_CONFIG } from '../../config/site.js';
import { createProceduralPlateSvgDataUri } from '../../db/seed.js';
import {
  DIFERENCIAIS_CROMOFORTE,
  PART_CONDITIONS,
  VEHICLE_TYPES,
} from '../../shared/constants.js';
import type {
  PublicBeforeAfterDto,
  PublicCategoryDto,
  PublicGalleryItemDto,
  PublicServiceDto,
} from '../../shared/types.js';
import { renderViteAssetTags } from './assets.js';
import { FAVICON_DATA_URI, GALLERY_FALLBACK_SVG, escapeHtml, renderLogo } from './logo.js';

export interface HomeViewProps {
  readonly csrfToken: string;
  readonly services: readonly PublicServiceDto[];
  readonly categories: readonly PublicCategoryDto[];
  readonly galleryItems: readonly PublicGalleryItemDto[];
  readonly beforeAfterItems: readonly PublicBeforeAfterDto[];
}

export function renderHomePage(props: HomeViewProps): string {
  const { stylesHtml, scriptsHtml } = renderViteAssetTags('src/client/main.ts');
  const contact = SITE_CONFIG.contact;

  const whatsappHref = contact.isWhatsappConfigured
    ? `https://wa.me/${contact.whatsappE164}?text=${encodeURIComponent(contact.defaultWhatsappMessage)}`
    : '#simulador';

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

  const diferenciaisHtml = DIFERENCIAIS_CROMOFORTE.map(
    (item) => `<li class="differential-item">
        <i data-lucide="check-circle-2" aria-hidden="true"></i>
        <span>${escapeHtml(item)}</span>
      </li>`
  ).join('\n');

  // Comparador Antes e Depois
  const firstBa = props.beforeAfterItems[0];
  const defaultBeforeFallback = createProceduralPlateSvgDataUri('before', 'PEÇA METÁLICA');
  const defaultAfterFallback = createProceduralPlateSvgDataUri('after', 'PEÇA METÁLICA');

  const baTabsHtml = props.beforeAfterItems
    .map((item, idx) => {
      const isActive = idx === 0;
      const fbBefore = escapeHtml(createProceduralPlateSvgDataUri('before', item.title.toUpperCase()));
      const fbAfter = escapeHtml(createProceduralPlateSvgDataUri('after', item.title.toUpperCase()));
      const beforeSrc = escapeHtml(item.beforeImagePath || createProceduralPlateSvgDataUri('before', item.title.toUpperCase()));
      const afterSrc = escapeHtml(item.afterImagePath || createProceduralPlateSvgDataUri('after', item.title.toUpperCase()));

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

  const initialBeforeSrc = escapeHtml(
    firstBa?.beforeImagePath || defaultBeforeFallback
  );
  const initialAfterSrc = escapeHtml(
    firstBa?.afterImagePath || defaultAfterFallback
  );
  const initialBaTitle = escapeHtml(firstBa?.title || 'Restauração Metalúrgica CROMOFORTE');
  const initialBaCategory = escapeHtml(firstBa?.categoryLabel || 'Comparativo Técnico');
  const initialBaDesc = escapeHtml(
    firstBa?.description ||
      'Arraste o controle central para comparar a superfície oxidada antes do banho e o acabamento cromado final.'
  );

  // Galeria e Filtros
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
      const descricao = escapeHtml(item.description);
      const imagem = escapeHtml(item.imagePath);
      const altText = escapeHtml(item.altText);

      return `<button
        type="button"
        class="gallery-card"
        data-reveal="scale"
        data-title="${titulo}"
        data-category="${categoria}"
        data-category-slug="${catSlug}"
        data-description="${descricao}"
        data-image="${imagem}"
        data-fallback="${escapedFallback}"
        aria-label="Ampliar imagem: ${titulo}"
      >
        <img
          src="${imagem}"
          alt="${altText}"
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

  // Opcoes do Simulador
  const vehicleOptionsHtml = VEHICLE_TYPES.map(
    (v) => `<option value="${escapeHtml(v.value)}">${escapeHtml(v.label)}</option>`
  ).join('\n');

  const conditionOptionsHtml = PART_CONDITIONS.map(
    (c) => `<option value="${escapeHtml(c.value)}">${escapeHtml(c.label)}</option>`
  ).join('\n');

  const serviceOptionsHtml = props.services
    .map((s) => {
      const t = escapeHtml(s.title);
      return `<option value="${t}">${t}</option>`;
    })
    .join('\n');

  // Informacoes de Contato (sem dados ficticios)
  const addressValueHtml = contact.isAddressConfigured
    ? `<span class="contact-info-value">${escapeHtml(contact.address)}</span>`
    : `<span class="contact-info-value contact-info-value--pending">Atendimento sob agendamento (configurável em COMPANY_ADDRESS)</span>`;

  const phoneValueHtml = contact.isPhoneConfigured
    ? contact.isWhatsappConfigured
      ? `<a href="tel:+${escapeHtml(contact.whatsappE164)}" class="contact-info-value">${escapeHtml(contact.phoneDisplay)}</a>`
      : `<span class="contact-info-value">${escapeHtml(contact.phoneDisplay)}</span>`
    : `<span class="contact-info-value contact-info-value--pending">Canal telefônico em configuração (COMPANY_PHONE_DISPLAY)</span>`;

  const emailValueHtml = contact.isEmailConfigured
    ? `<a href="mailto:${escapeHtml(contact.email)}" class="contact-info-value">${escapeHtml(contact.email)}</a>`
    : `<span class="contact-info-value contact-info-value--pending">Utilize o Simulador de Orçamento acima (COMPANY_EMAIL)</span>`;

  const hoursValueHtml = contact.isBusinessHoursConfigured
    ? `<span class="contact-info-value">${escapeHtml(contact.businessHours)}</span>`
    : `<span class="contact-info-value contact-info-value--pending">Horário comercial sob consulta (COMPANY_BUSINESS_HOURS)</span>`;

  const floatingWhatsappHtml = contact.isWhatsappConfigured
    ? `<a
    href="${escapeHtml(whatsappHref)}"
    class="whatsapp-float"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Solicitar orçamento via WhatsApp"
  >
    <i data-lucide="message-circle" aria-hidden="true"></i>
    <span class="whatsapp-tooltip">Fale no WhatsApp</span>
  </a>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(SITE_CONFIG.pageTitle)}</title>
  <meta name="description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta name="theme-color" content="#0f172a">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(SITE_CONFIG.brandUpper)}">
  <meta property="og:title" content="${escapeHtml(SITE_CONFIG.pageTitle)}">
  <meta property="og:description" content="${escapeHtml(SITE_CONFIG.description)}">
  <meta property="og:url" content="${escapeHtml(SITE_CONFIG.siteUrl)}">

  <!-- PWA & Icons -->
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">
  <link rel="apple-touch-icon" href="/icons/icon-192.png">

  <!-- Google Fonts: Poppins -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

  ${stylesHtml}
</head>
<body>

  <!-- 1. CABECALHO FIXO -->
  <header id="cabecalho">
    <div class="container header-inner">
      <a href="#inicio" class="brand-link" aria-label="CROMOFORTE - Início">
        ${renderLogo('header')}
      </a>

      <nav id="nav-principal" aria-label="Navegação principal">
        <ul class="nav-list">
          <li><a href="#inicio" class="nav-link active">Início</a></li>
          <li><a href="#servicos" class="nav-link">Serviços</a></li>
          <li><a href="#sobre" class="nav-link">Sobre</a></li>
          <li><a href="#antes-depois" class="nav-link">Antes/Depois</a></li>
          <li><a href="#galeria" class="nav-link">Galeria</a></li>
          <li><a href="#visualizador-3d" class="nav-link">3D</a></li>
          <li><a href="#simulador" class="nav-link">Orçamento</a></li>
          <li><a href="#rastreio" class="nav-link">Rastreio</a></li>
          <li><a href="#contato" class="nav-link">Contato</a></li>
        </ul>
      </nav>

      <div class="header-actions">
        <a href="#simulador" class="btn btn--primary btn--sm header-cta">
          <span>Simular Orçamento</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </a>
        <button
          type="button"
          id="menu-toggle"
          class="menu-toggle"
          aria-expanded="false"
          aria-controls="nav-principal"
          aria-label="Abrir menu"
        >
          <i data-lucide="menu" class="icon-menu" aria-hidden="true"></i>
          <i data-lucide="x" class="icon-close" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </header>

  <main>
    <!-- 2. HERO SECTION -->
    <section id="inicio">
      <div class="container hero-content" data-reveal="fade-up">
        <div class="hero-emblem">
          ${renderLogo('hero')}
        </div>

        <div class="hero-badge">• Alta Resistência • Durabilidade • Brilho</div>

        <h1 class="hero-title">CROMOFORTE</h1>

        <p class="hero-slogan">${escapeHtml(SITE_CONFIG.slogan)}</p>

        <p class="hero-description">
          Soluções avançadas em cromagem automotiva, cromagem industrial e revestimentos metálicos de alta performance. Unimos controle químico rigoroso, precisão dimensional e acabamento espelhado para elevar a resistência e a vida útil das suas peças.
        </p>

        <div class="hero-actions">
          <a href="#simulador" class="btn btn--primary">
            <span>Simular Orçamento Técnico</span>
            <i data-lucide="arrow-right" aria-hidden="true"></i>
          </a>
          <a href="#rastreio" class="btn btn--secondary">
            <span>Acompanhar Pedido</span>
            <i data-lucide="package-check" aria-hidden="true"></i>
          </a>
        </div>
      </div>
    </section>

    <!-- 3. NOSSOS SERVICOS -->
    <section id="servicos" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">O QUE FAZEMOS</span>
          <h2 class="section-title">Nossos Serviços</h2>
          <p class="section-subtitle">
            Processos eletrolíticos de precisão desenvolvidos para atender às exigências técnicas dos setores industrial, hidráulico e automotivo.
          </p>
        </div>

        <div class="services-grid">
          ${servicesHtml}
        </div>
      </div>
    </section>

    <!-- 4. QUEM SOMOS -->
    <section id="sobre" class="section section--darker">
      <div class="container about-grid">
        <div class="about-content" data-reveal="fade-up">
          <span class="section-eyebrow">QUEM SOMOS</span>
          <h2 class="section-title">Excelência em Cromagem Automotiva e Industrial</h2>
          <p class="about-text">
            A CROMOFORTE atua com rigor técnico em revestimentos superficiais, combinando controle químico contínuo de banhos, preparação metalúrgica criteriosa e inspeção dimensional em cada etapa. Entregamos aderência superior, uniformidade de camada e acabamento de alto padrão para peças unitárias ou lotes industriais.
          </p>

          <ul class="differentials-list">
            ${diferenciaisHtml}
          </ul>

          <a href="#simulador" class="btn btn--primary">
            <span>Solicitar Avaliação</span>
            <i data-lucide="message-square" aria-hidden="true"></i>
          </a>
        </div>

        <div class="stats-grid" aria-label="Indicadores técnicos de referência" data-reveal="scale">
          <div class="stat-card">
            <span class="stat-value" data-counter="15" data-suffix="+">15+</span>
            <span class="stat-label">Anos de Experiência Técnica</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="5000" data-suffix="+">5000+</span>
            <span class="stat-label">Peças e Projetos Tratados</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="98" data-suffix="%">98%</span>
            <span class="stat-label">Índice de Aprovação</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="6" data-suffix="">6</span>
            <span class="stat-label">Etapas Rastreadas de Qualidade</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. COMPARADOR ANTES E DEPOIS -->
    <section id="antes-depois" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRANSFORMAÇÃO REAL</span>
          <h2 class="section-title">Comparador Antes e Depois</h2>
          <p class="section-subtitle">
            Deslize a divisória horizontal (ou utilize as setas do teclado) para inspecionar a diferença entre a peça oxidada e o revestimento CROMOFORTE.
          </p>
        </div>

        <div class="ba-wrapper" data-reveal="scale">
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
                  alt="${initialBaTitle} — Depois da cromagem CROMOFORTE"
                  decoding="async"
                >
              </div>
              <div class="ba-layer ba-layer--before">
                <img
                  id="ba-img-before"
                  src="${initialBeforeSrc}"
                  alt="${initialBaTitle} — Antes da cromagem"
                  decoding="async"
                >
              </div>

              <span class="ba-tag ba-tag--before">Antes (Oxidado)</span>
              <span class="ba-tag ba-tag--after">Depois (CROMOFORTE)</span>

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
              <a href="#simulador" class="btn btn--secondary btn--sm">
                <span>Restaurar peça semelhante</span>
                <i data-lucide="arrow-right" aria-hidden="true"></i>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. GALERIA COM FILTROS E BUSCA -->
    <section id="galeria" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">NOSSO TRABALHO</span>
          <h2 class="section-title">Galeria de Projetos</h2>
          <p class="section-subtitle">
            Filtre por segmento ou pesquise pelo nome da peça para explorar os padrões de acabamento CROMOFORTE.
          </p>
        </div>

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
              placeholder="Buscar peça ou categoria..."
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

      <!-- Modal Lightbox -->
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
            <img id="lightbox-img" src="${GALLERY_FALLBACK_SVG}" alt="Projeto CROMOFORTE">
            <button type="button" id="lightbox-next" class="lightbox-nav lightbox-nav--next" aria-label="Próximo projeto">
              <i data-lucide="chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lightbox-caption">
            <div>
              <span id="lightbox-category" class="lightbox-meta-category"></span>
              <h3 id="lightbox-title" class="lightbox-meta-title"></h3>
              <p id="lightbox-desc" class="lightbox-meta-desc"></p>
            </div>
            <span id="lightbox-counter" class="lightbox-counter">1 / ${props.galleryItems.length}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 7. VISUALIZADOR 3D DE PECAS AUTOMOTIVAS -->
    <section id="visualizador-3d" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">INSPEÇÃO INTERATIVA</span>
          <h2 class="section-title">Visualizador 3D de Acabamento Cromado</h2>
          <p class="section-subtitle">
            Rotacione, aproxime e alterne entre os tipos de revestimento metálico em tempo real com carregamento otimizado sob demanda.
          </p>
        </div>

        <div
          id="viewer3d-root"
          class="viewer3d-card"
          data-model-glb="${escapeHtml(SITE_CONFIG.model3dGlbPath)}"
          data-reveal="scale"
        >
          <div class="viewer3d-toolbar">
            <div class="viewer3d-finishes" role="group" aria-label="Simular tipo de acabamento no modelo 3D">
              <button type="button" class="finish-chip is-active" data-finish="mirror_chrome">
                Cromo Decorativo Espelhado
              </button>
              <button type="button" class="finish-chip" data-finish="hard_chrome">
                Cromo Duro Industrial
              </button>
              <button type="button" class="finish-chip" data-finish="raw_oxidized">
                Peça Bruta Pré-Banho
              </button>
            </div>

            <button type="button" id="viewer3d-reset" class="btn btn--secondary btn--sm">
              <i data-lucide="rotate-3d" aria-hidden="true"></i>
              <span>Centralizar Câmera</span>
            </button>
          </div>

          <div id="viewer3d-viewport" class="viewer3d-viewport" aria-label="Área de renderização 3D de peça automotiva">
            <div id="viewer3d-overlay" class="viewer3d-overlay">
              <p id="viewer3d-status-text">Módulo 3D pronto para carregamento sob demanda.</p>
              <button type="button" id="viewer3d-activate" class="btn btn--primary btn--sm">
                <i data-lucide="box" aria-hidden="true"></i>
                <span>Ativar Inspeção 3D Interativa</span>
              </button>
            </div>
          </div>

          <div class="viewer3d-hint">
            <span>Arraste para rotacionar a peça • Use pinça ou botão de câmera para inspecionar reflexos</span>
            <span>Renderização WebGL sob demanda (Zero impacto no carregamento inicial)</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 8. SIMULADOR DE ORCAMENTO INTERATIVO -->
    <section id="simulador" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">SOLICITAÇÃO TÉCNICA</span>
          <h2 class="section-title">Simulador de Orçamento</h2>
          <p class="section-subtitle">
            Informe as características da peça, anexe fotos opcionais e receba imediatamente seu código único de acompanhamento.
          </p>
        </div>

        <div class="simulator-layout">
          <div class="panel-card" data-reveal="fade-up">
            <div class="notice-banner">
              <i data-lucide="shield-check" aria-hidden="true"></i>
              <p>
                <strong>Avaliação Técnica Real:</strong> Não exibimos preços automáticos definitivos sem análise prévia. O valor exato depende de dimensões, geometria, espessura de camada e grau de oxidação avaliados pela equipe CROMOFORTE.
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

              <div class="form-row">
                <div class="form-group">
                  <label for="vehicleType" class="form-label">Tipo de Veículo / Aplicação</label>
                  <select id="vehicleType" name="vehicleType" class="form-control" required>
                    <option value="" disabled selected>Selecione a aplicação</option>
                    ${vehicleOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="partName" class="form-label">Peça que Deseja Cromar</label>
                  <input
                    type="text"
                    id="partName"
                    name="partName"
                    class="form-control"
                    placeholder="Ex.: Para-choque dianteiro, Haste hidráulica..."
                    required
                  >
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="servico" class="form-label">Serviço Desejado</label>
                  <select id="servico" name="serviceTitle" class="form-control" required>
                    <option value="" disabled selected>Selecione o serviço</option>
                    ${serviceOptionsHtml}
                    <option value="Outro">Outro / Sob Avaliação</option>
                  </select>
                </div>

                <div class="form-group">
                  <label for="partCondition" class="form-label">Estado de Conservação da Peça</label>
                  <select id="partCondition" name="partCondition" class="form-control" required>
                    <option value="" disabled selected>Selecione o estado atual</option>
                    ${conditionOptionsHtml}
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label for="quote-photos" class="form-label">
                  Fotos da Peça (Opcional — até 3 imagens JPEG, PNG ou WebP de até 5 MB)
                </label>
                <label for="quote-photos" class="upload-dropzone">
                  <i data-lucide="upload" aria-hidden="true"></i>
                  <span>Clique para selecionar fotos da peça</span>
                  <small class="text-muted">Validação de segurança aplicada no envio</small>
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

              <div class="form-group">
                <label for="customerName" class="form-label">Nome Completo ou Empresa</label>
                <input
                  type="text"
                  id="customerName"
                  name="customerName"
                  class="form-control"
                  placeholder="Digite seu nome completo"
                  autocomplete="name"
                  required
                >
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="customerEmail" class="form-label">E-mail</label>
                  <input
                    type="email"
                    id="customerEmail"
                    name="customerEmail"
                    class="form-control"
                    placeholder="voce@empresa.com.br"
                    autocomplete="email"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="customerPhone" class="form-label">Telefone / WhatsApp</label>
                  <input
                    type="tel"
                    id="customerPhone"
                    name="customerPhone"
                    class="form-control"
                    placeholder="(00) 00000-0000"
                    autocomplete="tel"
                    maxlength="15"
                    required
                  >
                </div>
              </div>

              <div class="form-group">
                <label for="notes" class="form-label">Informações Adicionais</label>
                <textarea
                  id="notes"
                  name="notes"
                  class="form-control"
                  rows="4"
                  placeholder="Informe medidas aproximadas, quantidade de peças, prazo desejado ou especificações técnicas"
                  required
                ></textarea>
              </div>

              <div id="simulator-feedback" class="form-feedback" role="alert" aria-live="polite"></div>

              <button type="submit" id="btn-submit-quote" class="btn btn--primary btn--full">
                <span class="btn-spinner" aria-hidden="true"></span>
                <i data-lucide="send" class="btn-icon-send" aria-hidden="true"></i>
                <span id="btn-submit-quote-label">Gerar Protocolo e Solicitar Orçamento</span>
              </button>
            </form>
          </div>

          <aside class="panel-card" data-reveal="fade-up" aria-label="Como funciona o processo de orçamento">
            <h3 class="service-title">Fluxo Duplo Integrado</h3>
            <p class="about-text">
              Sua solicitação é registrada com segurança em nossa base técnica e gera instantaneamente um protocolo rastreável.
            </p>
            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true"><i data-lucide="file-text"></i></span>
                <div>
                  <span class="contact-info-label">1. Registro &amp; E-mail Técnico</span>
                  <span class="contact-info-value">Dados e fotos ficam disponíveis para análise da engenharia CROMOFORTE.</span>
                </div>
              </li>
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true"><i data-lucide="package"></i></span>
                <div>
                  <span class="contact-info-label">2. Código Único CF-XXXX-XXXX</span>
                  <span class="contact-info-value">Consulte a evolução das 6 etapas do serviço a qualquer momento no site.</span>
                </div>
              </li>
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true"><i data-lucide="message-circle"></i></span>
                <div>
                  <span class="contact-info-label">3. Resumo para WhatsApp</span>
                  <span class="contact-info-value">Ao concluir, encaminhe o resumo estruturado diretamente para agilizar o contato.</span>
                </div>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </section>

    <!-- 9. ACOMPANHAMENTO DE PEDIDOS PELO CLIENTE -->
    <section id="rastreio" class="section">
      <div class="container tracker-container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRANSPARÊNCIA EM TEMPO REAL</span>
          <h2 class="section-title">Acompanhamento de Pedidos</h2>
          <p class="section-subtitle">
            Consulte a etapa atual da sua peça informando o código de protocolo e os 4 últimos dígitos do telefone (ou e-mail cadastrado).
          </p>
        </div>

        <div class="panel-card" data-reveal="scale">
          <form id="form-rastreio" class="tracker-form" action="/api/orders/track" method="POST" novalidate>
            <div class="form-group" style="margin-bottom:0">
              <label for="track-code" class="form-label">Código de Acompanhamento</label>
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
              <label for="track-verifier" class="form-label">Verificação (4 últimos dígitos do tel. ou e-mail)</label>
              <input
                type="text"
                id="track-verifier"
                name="verifier"
                class="form-control"
                placeholder="Ex.: 9876 ou voce@email.com"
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
        </div>
      </div>
    </section>

    <!-- 10. CONTATO INSTITUCIONAL -->
    <section id="contato" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">CANAIS DE ATENDIMENTO</span>
          <h2 class="section-title">Informações de Contato</h2>
          <p class="section-subtitle">
            Dados institucionais e canais diretos para recebimento técnico de peças automotivas e lotes industriais.
          </p>
        </div>

        <div class="contact-grid" data-reveal="fade-up">
          <div class="panel-card">
            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="map-pin"></i>
                </span>
                <div>
                  <span class="contact-info-label">Endereço</span>
                  ${addressValueHtml}
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="phone"></i>
                </span>
                <div>
                  <span class="contact-info-label">Telefone / WhatsApp</span>
                  ${phoneValueHtml}
                </div>
              </li>
            </ul>
          </div>

          <div class="panel-card">
            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="mail"></i>
                </span>
                <div>
                  <span class="contact-info-label">E-mail Corporativo</span>
                  ${emailValueHtml}
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="clock"></i>
                </span>
                <div>
                  <span class="contact-info-label">Horário de Atendimento</span>
                  ${hoursValueHtml}
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- 11. RODAPE UNICO -->
  <footer>
    <div class="container footer-inner">
      <div class="footer-brand">
        ${renderLogo('footer')}
        <span class="footer-slogan">${escapeHtml(SITE_CONFIG.slogan)}</span>
      </div>

      <p class="footer-copy">© ${SITE_CONFIG.copyrightYear} CROMOFORTE. Todos os direitos reservados.</p>

      <nav class="footer-links" aria-label="Links rápidos do rodapé">
        <a href="#inicio">Início</a>
        <a href="#servicos">Serviços</a>
        <a href="#galeria">Galeria</a>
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
