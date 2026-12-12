export function initNavigation(): void {
  const header = document.getElementById('cabecalho');
  const nav = document.getElementById('nav-principal');
  const menuToggle = document.getElementById('menu-toggle') as HTMLButtonElement | null;
  const navLinks = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('#nav-principal .nav-link')
  );

  // Deriva as secoes monitoradas diretamente dos links da navegacao principal
  const trackedEntries: Array<{ id: string; section: HTMLElement; top: number }> = [];
  const validNavIds = new Set<string>();

  for (const link of navLinks) {
    const href = (link.getAttribute('href') || '').trim();
    if (!href.startsWith('#') || href.length <= 1) continue;
    const id = href.slice(1);
    const section = document.getElementById(id);
    if (section && !validNavIds.has(id)) {
      validNavIds.add(id);
      trackedEntries.push({ id, section, top: 0 });
    }
  }

  let currentActiveId = trackedEntries[0]?.id ?? 'inicio';
  let isHeaderScrolled = false;
  let cachedHeaderHeight = 80;
  let cachedDocHeight = 0;
  let manualLockId: string | null = null;
  let manualLockTimer: number | null = null;
  let scrollRafId: number | null = null;
  let measureRafId: number | null = null;

  // Cache de geometria fora do loop de scroll para evitar forced reflow por frame
  function measureSectionOffsets(): void {
    const scrollY = window.scrollY || window.pageYOffset;
    cachedHeaderHeight = header ? header.offsetHeight : 80;
    cachedDocHeight = document.documentElement.scrollHeight;
    for (const entry of trackedEntries) {
      entry.top = entry.section.getBoundingClientRect().top + scrollY;
    }
  }

  function scheduleMeasure(): void {
    if (measureRafId !== null) return;
    measureRafId = window.requestAnimationFrame(() => {
      measureRafId = null;
      measureSectionOffsets();
      updateScrollState();
    });
  }

  function setActiveNav(targetId: string): void {
    if (!validNavIds.has(targetId)) return;
    currentActiveId = targetId;

    for (const link of navLinks) {
      const isCurrent = link.getAttribute('href') === `#${targetId}`;
      link.classList.toggle('active', isCurrent);
      if (isCurrent) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  function lockManualSelection(targetId: string): void {
    if (!validNavIds.has(targetId)) return;
    manualLockId = targetId;
    setActiveNav(targetId);

    if (manualLockTimer !== null) {
      window.clearTimeout(manualLockTimer);
    }
    manualLockTimer = window.setTimeout(() => {
      manualLockId = null;
      manualLockTimer = null;
      updateScrollState();
    }, 850);
  }

  function setMenuOpen(isOpen: boolean): void {
    if (!nav || !menuToggle) return;
    nav.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu de navegação');
  }

  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isCurrentlyOpen);
    });

    document.addEventListener('click', (event: MouseEvent) => {
      const isOpen = nav.classList.contains('is-open');
      const target = event.target as Node | null;
      if (!isOpen || !target) return;
      if (!nav.contains(target) && !menuToggle.contains(target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // Sincroniza clique imediato em links do header, rodape e ancora da marca
  const anchorLinks = document.querySelectorAll<HTMLAnchorElement>(
    '#nav-principal .nav-link[href^="#"], .footer-links a[href^="#"], .brand-link[href^="#"]'
  );
  anchorLinks.forEach((link) => {
    link.addEventListener('click', () => {
      const href = (link.getAttribute('href') || '').trim();
      const targetId = href.startsWith('#') ? href.slice(1) : '';
      if (targetId && validNavIds.has(targetId)) {
        lockManualSelection(targetId);
      }
      if (nav?.contains(link)) {
        setMenuOpen(false);
      }
    });
  });

  function resolveActiveIdFromScroll(scrollY: number): string {
    if (trackedEntries.length === 0) {
      return currentActiveId;
    }

    if (cachedDocHeight > 0 && window.innerHeight + scrollY >= cachedDocHeight - 24) {
      const lastEntry = trackedEntries[trackedEntries.length - 1];
      return lastEntry ? lastEntry.id : currentActiveId;
    }

    const triggerLine = scrollY + cachedHeaderHeight + 110;
    let resolvedId = trackedEntries[0]?.id ?? 'inicio';

    for (const entry of trackedEntries) {
      if (triggerLine >= entry.top) {
        resolvedId = entry.id;
      }
    }

    return resolvedId;
  }

  function updateScrollState(): void {
    const scrollY = window.scrollY || window.pageYOffset;

    const nextScrolled = scrollY > 20;
    if (header && nextScrolled !== isHeaderScrolled) {
      isHeaderScrolled = nextScrolled;
      header.classList.toggle('is-scrolled', nextScrolled);
    }

    if (manualLockId !== null) {
      const lockedEntry = trackedEntries.find((e) => e.id === manualLockId);
      if (lockedEntry) {
        const expectedScroll = Math.max(0, lockedEntry.top - (cachedHeaderHeight + 16));
        if (Math.abs(scrollY - expectedScroll) <= 32) {
          manualLockId = null;
          if (manualLockTimer !== null) {
            window.clearTimeout(manualLockTimer);
            manualLockTimer = null;
          }
        }
      }
      return;
    }

    const nextActiveId = resolveActiveIdFromScroll(scrollY);
    if (nextActiveId !== currentActiveId) {
      setActiveNav(nextActiveId);
    }
  }

  function scheduleScrollUpdate(): void {
    if (scrollRafId !== null) return;
    scrollRafId = window.requestAnimationFrame(() => {
      scrollRafId = null;
      updateScrollState();
    });
  }

  function syncFromLocationHash(): void {
    const hashId = window.location.hash.replace(/^#/, '').trim();
    if (hashId && validNavIds.has(hashId)) {
      lockManualSelection(hashId);
      return;
    }
    setActiveNav(resolveActiveIdFromScroll(window.scrollY || window.pageYOffset));
  }

  measureSectionOffsets();
  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', scheduleMeasure, { passive: true });
  window.addEventListener('load', scheduleMeasure, { once: true });
  window.addEventListener('hashchange', syncFromLocationHash);
  window.addEventListener('popstate', syncFromLocationHash);

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(() => scheduleMeasure());
    ro.observe(document.body);
  }

  syncFromLocationHash();
  updateScrollState();
}
