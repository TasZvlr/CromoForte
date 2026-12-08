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
        `${card.dataset.title || ''} ${card.dataset.category || ''} ${card.dataset.description || ''}`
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
    lightboxImg.alt = card.dataset.title || 'Projeto CROMOFORTE';

    if (lightboxCategory) lightboxCategory.textContent = card.dataset.category || '';
    if (lightboxTitle) lightboxTitle.textContent = card.dataset.title || '';
    if (lightboxDesc) lightboxDesc.textContent = card.dataset.description || '';
    if (lightboxCounter) lightboxCounter.textContent = `${currentLightboxIdx + 1} / ${total}`;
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

  function closeLightbox(): void {
    if (!lightboxModal || !lightboxModal.classList.contains('is-open')) return;
    lightboxModal.classList.remove('is-open');
    lightboxModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    lastFocusedTrigger?.focus();
  }

  if (allCards.length > 0 && lightboxModal) {
    allCards.forEach((card) => {
      card.addEventListener('click', () => openLightboxForCard(card));
    });

    lightboxClose?.addEventListener('click', closeLightbox);
    lightboxPrev?.addEventListener('click', () => renderLightboxItem(currentLightboxIdx - 1));
    lightboxNext?.addEventListener('click', () => renderLightboxItem(currentLightboxIdx + 1));

    lightboxModal.addEventListener('click', (event: MouseEvent) => {
      if (event.target === lightboxModal) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (event: KeyboardEvent) => {
      if (!lightboxModal.classList.contains('is-open')) return;
      if (event.key === 'Escape') {
        closeLightbox();
      } else if (event.key === 'ArrowRight') {
        renderLightboxItem(currentLightboxIdx + 1);
      } else if (event.key === 'ArrowLeft') {
        renderLightboxItem(currentLightboxIdx - 1);
      }
    });
  }

  applyFilters();
}
