export function initNavigation(): void {
  const header = document.getElementById('cabecalho');
  const nav = document.getElementById('nav-principal');
  const menuToggle = document.getElementById('menu-toggle') as HTMLButtonElement | null;
  const navLinks = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('#nav-principal .nav-link')
  );

  function setMenuOpen(isOpen: boolean): void {
    if (!nav || !menuToggle) return;
    nav.classList.toggle('is-open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  }

  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isCurrentlyOpen);
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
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

  const sectionIds = [
    'inicio',
    'servicos',
    'materiais',
    'portfolio',
    'envio-nacional',
    'simulador',
    'rastreio',
    'faq',
    'contato',
  ] as const;

  const sections = sectionIds
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null);

  function updateScrollState(): void {
    const scrollY = window.scrollY || window.pageYOffset;

    if (header) {
      header.classList.toggle('is-scrolled', scrollY > 20);
    }

    const headerOffset = (header ? header.offsetHeight : 80) + 100;
    let activeId = 'inicio';

    for (const section of sections) {
      if (scrollY >= section.offsetTop - headerOffset) {
        activeId = section.id;
      }
    }

    if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 24) {
      activeId = 'contato';
    }

    navLinks.forEach((link) => {
      const target = link.getAttribute('href');
      const isActive = target === `#${activeId}`;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();
}
