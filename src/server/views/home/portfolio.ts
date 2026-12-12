import { createProceduralPlateSvgDataUri } from '../../../db/seed.js';
import { GALLERY_FALLBACK_SVG, escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderPortfolioSection(ctx: HomeRenderContext): string {
  const { beforeAfterItems, categories, galleryItems } = ctx.props;

  const firstBa = beforeAfterItems[0];
  const defaultBeforeFallback = createProceduralPlateSvgDataUri('before', 'PEÇA METÁLICA');
  const defaultAfterFallback = createProceduralPlateSvgDataUri('after', 'PEÇA METÁLICA');

  const baTabsHtml = beforeAfterItems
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

  const categoryChipsHtml = categories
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

  const galleryCardsHtml = galleryItems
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

  return `<!-- 5. VITRINE UNIFICADA: ANTES/DEPOIS + GALERIA FILTRAVEL -->
    <section id="portfolio" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRANSFORMAÇÃO METALÚRGICA</span>
          <h2 class="section-title">Antes &amp; Depois e Portfólio de Cromagem</h2>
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
            ${galleryItems.length} projetos exibidos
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
            <img
              id="lightbox-img"
              src="${escapedFallback}"
              alt="Projeto Cromoforte"
              width="800"
              height="600"
              decoding="async"
            >
            <button type="button" id="lightbox-next" class="lightbox-nav lightbox-nav--next" aria-label="Próximo projeto">
              <i data-lucide="chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lightbox-caption">
            <div class="lightbox-caption-text">
              <div class="lightbox-caption-top">
                <span id="lightbox-category" class="lightbox-meta-category"></span>
                <span id="lightbox-counter" class="lightbox-counter">1 / ${galleryItems.length}</span>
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
    </section>`;
}
