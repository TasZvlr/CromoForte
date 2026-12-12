import './styles/CROMOFORTE.css';
import { refreshIcons } from './modules/icons.js';
import { initNavigation } from './modules/navigation.js';
import { initScrollReveal } from './modules/scrollReveal.js';

function initImageFallbacks(): void {
  const galleryButtons = document.querySelectorAll<HTMLButtonElement>('.gallery-card');
  galleryButtons.forEach((btn) => {
    const img = btn.querySelector('img');
    const fallback = btn.dataset.fallback || '';
    if (!img || !fallback) return;
    img.addEventListener(
      'error',
      () => {
        if (img.src !== fallback) {
          img.src = fallback;
        }
      },
      { once: true }
    );
  });

  const baStage = document.getElementById('ba-stage');
  const beforeImg = document.getElementById('ba-img-before') as HTMLImageElement | null;
  const afterImg = document.getElementById('ba-img-after') as HTMLImageElement | null;
  const fbBefore = baStage?.dataset.defaultBefore || '';
  const fbAfter = baStage?.dataset.defaultAfter || '';

  if (beforeImg && fbBefore) {
    beforeImg.addEventListener(
      'error',
      () => {
        if (beforeImg.src !== fbBefore) beforeImg.src = fbBefore;
      },
      { once: true }
    );
  }
  if (afterImg && fbAfter) {
    afterImg.addEventListener(
      'error',
      () => {
        if (afterImg.src !== fbAfter) afterImg.src = fbAfter;
      },
      { once: true }
    );
  }
}

function hydrateOnVisible(sectionId: string, loader: () => Promise<void>): void {
  const el = document.getElementById(sectionId);
  if (!el) return;

  let loadPromise: Promise<void> | null = null;
  let hydrated = false;
  const run = (): Promise<void> => {
    if (!loadPromise) {
      loadPromise = loader().then(() => {
        hydrated = true;
      });
    }
    return loadPromise;
  };

  if (window.location.hash === `#${sectionId}` || !('IntersectionObserver' in window)) {
    void run();
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void run();
      }
    },
    { rootMargin: '500px 0px' }
  );
  observer.observe(el);

  // Garante hidratacao imediata se usuario clicar em links/CTAs que apontam para a secao
  document.addEventListener(
    'click',
    (event: MouseEvent) => {
      if (hydrated) return;
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const preselectBtn =
        sectionId === 'simulador'
          ? target.closest<HTMLElement>('[data-select-service], [data-select-material]')
          : null;
      if (target.closest(`a[href="#${sectionId}"]`) || preselectBtn) {
        observer.disconnect();
        void run().then(() => {
          if (preselectBtn) {
            preselectBtn.click();
          }
        });
      }
    },
    { passive: true }
  );

  if (sectionId === 'simulador') {
    window.addEventListener('cromoforte:prefill-quote', (event: Event) => {
      if (hydrated) return;
      const detail = (event as CustomEvent).detail;
      observer.disconnect();
      void run().then(() => {
        window.dispatchEvent(new CustomEvent('cromoforte:prefill-quote', { detail }));
      });
    });
  }
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignora falha silenciosamente em contextos sem suporte a SW
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  refreshIcons();
  initImageFallbacks();
  initNavigation();
  initScrollReveal();

  // Carregamento sob demanda de modulos pesados abaixo da dobra (code splitting)
  hydrateOnVisible('portfolio', async () => {
    const [{ initBeforeAfterComparator }, { initGalleryAndLightbox }] = await Promise.all([
      import('./modules/beforeAfter.js'),
      import('./modules/galleryFilter.js'),
    ]);
    initBeforeAfterComparator();
    initGalleryAndLightbox();
  });

  hydrateOnVisible('simulador', async () => {
    const { initQuoteSimulator } = await import('./modules/quoteSimulator.js');
    initQuoteSimulator();
  });

  hydrateOnVisible('rastreio', async () => {
    const { initOrderTracker } = await import('./modules/orderTracker.js');
    initOrderTracker();
  });

  registerServiceWorker();
});
