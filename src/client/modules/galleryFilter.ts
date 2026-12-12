import { dispatchPrefillQuote } from './beforeAfter.js';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function initGalleryAndLightbox(): void {
  const allCards = Array.from(document.querySelectorAll<HTMLButtonElement>('.gallery-card'));
  const filterChips = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]')
  );
  const searchInput = document.getElementById('gallery-search') as HTMLInputElement | null;
  const resetBtn = document.getElementById('gallery-reset') as HTMLButtonElement | null;
  const emptyState = document.getElementById('gallery-empty');
  const statusEl = document.getElementById('gallery-status');

  const lightboxModal = document.getElementById('lightbox-modal');
  const lightboxImg = document.getElementById('lightbox-img') as HTMLImageElement | null;
  const lightboxCategory = document.getElementById('lightbox-category');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxDesc = document.getElementById('lightbox-desc');
  const lightboxCounter = document.getElementById('lightbox-counter');
  const lightboxClose = document.getElementById('lightbox-close') as HTMLButtonElement | null;
  const lightboxPrev = document.getElementById('lightbox-prev') as HTMLButtonElement | null;
  const lightboxNext = document.getElementById('lightbox-next') as HTMLButtonElement | null;
  const lightboxQuoteBtn = document.getElementById('lightbox-quote-btn') as HTMLButtonElement | null;
  const lightboxShareBtn = document.getElementById('lightbox-share-btn') as HTMLButtonElement | null;
  const lightboxShareLabel = document.getElementById('lightbox-share-label');

  let activeCategory = 'all';
  let searchQuery = '';
  let visibleCards: HTMLButtonElement[] = [...allCards];
  let currentLightboxIdx = 0;
  let lastFocusedTrigger: HTMLElement | null = null;
  let debounceTimer: number | undefined;

  function applyFilters(): void {
    const normalizedQuery = normalizeSearchText(searchQuery);
    visibleCards = [];

    for (const card of allCards) {
      const catSlug = card.dataset.categorySlug || '';
      const haystack = normalizeSearchText(
        `${card.dataset.title || ''} ${card.dataset.category || ''} ${card.dataset.description || ''} ${card.dataset.serviceTitle || ''}`
      );

      const matchCat = activeCategory === 'all' || catSlug === activeCategory;
      const matchSearch = normalizedQuery === '' || haystack.includes(normalizedQuery);
      const isVisible = matchCat && matchSearch;

      card.hidden = !isVisible;
      card.classList.toggle('is-filtered-out', !isVisible);
      if (isVisible) {
        visibleCards.push(card);
      }
    }

    if (emptyState) {
      emptyState.hidden = visibleCards.length > 0;
    }

    if (statusEl) {
      statusEl.textContent =
        visibleCards.length === 1
          ? '1 projeto exibido'
          : `${visibleCards.length} projetos exibidos`;
    }
  }

  filterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeCategory = chip.dataset.galleryFilter || 'all';
      filterChips.forEach((c) => {
        c.classList.toggle('is-active', c === chip);
        c.setAttribute('aria-pressed', String(c === chip));
      });
      applyFilters();
    });
  });

  searchInput?.addEventListener('input', () => {
    if (debounceTimer !== undefined) {
      window.clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      searchQuery = searchInput.value;
      applyFilters();
    }, 150);
  });

  resetBtn?.addEventListener('click', () => {
    activeCategory = 'all';
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    filterChips.forEach((c) => {
      const isAll = c.dataset.galleryFilter === 'all';
      c.classList.toggle('is-active', isAll);
      c.setAttribute('aria-pressed', String(isAll));
    });
    applyFilters();
    searchInput?.focus();
  });

  function renderLightboxItem(index: number): void {
    if (!visibleCards.length || !lightboxImg) return;
    const total = visibleCards.length;
    currentLightboxIdx = ((index % total) + total) % total;

    const card = visibleCards[currentLightboxIdx];
    if (!card) return;

    const cardImg = card.querySelector('img');
    const fallbackSrc = card.dataset.fallback || '';
    const imgSrc =
      (cardImg && cardImg.currentSrc) ||
      (cardImg && cardImg.src) ||
      card.dataset.image ||
      fallbackSrc;

    lightboxImg.onerror = () => {
      lightboxImg.onerror = null;
      if (fallbackSrc) lightboxImg.src = fallbackSrc;
    };
    lightboxImg.src = imgSrc;
    lightboxImg.alt = card.dataset.title || 'Projeto Cromoforte';

    if (lightboxCategory) lightboxCategory.textContent = card.dataset.category || '';
    if (lightboxTitle) lightboxTitle.textContent = card.dataset.title || '';
    if (lightboxDesc) lightboxDesc.textContent = card.dataset.description || '';
    if (lightboxCounter) lightboxCounter.textContent = `${currentLightboxIdx + 1} / ${total}`;
    if (lightboxShareLabel) lightboxShareLabel.textContent = 'Compartilhar';
  }

  function openLightboxForCard(card: HTMLButtonElement): void {
    if (!lightboxModal) return;
    const idx = visibleCards.indexOf(card);
    if (idx === -1) return;
    lastFocusedTrigger = card;
    renderLightboxItem(idx);
    lightboxModal.classList.add('is-open');
    lightboxModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    lightboxClose?.focus();
  }

  function closeLightbox(restoreFocus = true): void {
    if (!lightboxModal || !lightboxModal.classList.contains('is-open')) return;
    lightboxModal.classList.remove('is-open');
    lightboxModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (restoreFocus) {
      lastFocusedTrigger?.focus();
    }
  }

  lightboxQuoteBtn?.addEventListener('click', () => {
    const activeCard = visibleCards[currentLightboxIdx];
    const title = activeCard?.dataset.title || '';
    const serviceTitle = activeCard?.dataset.serviceTitle || '';
    closeLightbox(false);
    dispatchPrefillQuote({
      partName: title ? `Peça semelhante a: ${title}` : '',
      serviceTitle,
    });
  });

  lightboxShareBtn?.addEventListener('click', async () => {
    const activeCard = visibleCards[currentLightboxIdx];
    const title = activeCard?.dataset.title || 'Projeto Cromoforte';
    const shareUrl = `${window.location.origin}/#portfolio`;
    const shareText = `Confira este trabalho de cromagem da Cromoforte: ${title}`;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `Cromoforte — ${title}`, text: shareText, url: shareUrl });
        return;
      } catch {
        // Fallback para copiar link
      }
    }

    try {
      await navigator.clipboard?.writeText(`${shareText} — ${shareUrl}`);
      if (lightboxShareLabel) {
        lightboxShareLabel.textContent = 'Link copiado!';
        window.setTimeout(() => {
          lightboxShareLabel.textContent = 'Compartilhar';
        }, 2200);
      }
    } catch {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
        '_blank',
        'noopener,noreferrer'
      );
    }
  });

  if (allCards.length > 0 && lightboxModal) {
    allCards.forEach((card) => {
      card.addEventListener('click', () => openLightboxForCard(card));
    });

    lightboxClose?.addEventListener('click', () => closeLightbox(true));
    lightboxPrev?.addEventListener('click', () => renderLightboxItem(currentLightboxIdx - 1));
    lightboxNext?.addEventListener('click', () => renderLightboxItem(currentLightboxIdx + 1));

    lightboxModal.addEventListener('click', (event: MouseEvent) => {
      if (event.target === lightboxModal) {
        closeLightbox(true);
      }
    });

    document.addEventListener('keydown', (event: KeyboardEvent) => {
      if (!lightboxModal.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        closeLightbox(true);
      } else if (event.key === 'ArrowRight') {
        renderLightboxItem(currentLightboxIdx + 1);
      } else if (event.key === 'ArrowLeft') {
        renderLightboxItem(currentLightboxIdx - 1);
      } else if (event.key === 'Tab') {
        const focusables = Array.from(
          lightboxModal.querySelectorAll<HTMLElement>(
            'button:not([disabled]):not([hidden]), a[href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !lightboxModal.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !lightboxModal.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  applyFilters();
}
