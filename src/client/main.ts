import './styles/CROMOFORTE.css';
import { initBeforeAfterComparator } from './modules/beforeAfter.js';
import { initGalleryAndLightbox } from './modules/galleryFilter.js';
import { refreshIcons } from './modules/icons.js';
import { initNavigation } from './modules/navigation.js';
import { initOrderTracker } from './modules/orderTracker.js';
import { initQuoteSimulator } from './modules/quoteSimulator.js';
import { initScrollReveal } from './modules/scrollReveal.js';
import type { FinishPresetKey, Viewer3dController } from './modules/viewer3d.lazy.js';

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

function initLazyViewer3d(): void {
  const root = document.getElementById('viewer3d-root');
  const viewport = document.getElementById('viewer3d-viewport');
  const overlay = document.getElementById('viewer3d-overlay');
  const statusText = document.getElementById('viewer3d-status-text');
  const activateBtn = document.getElementById('viewer3d-activate') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('viewer3d-reset') as HTMLButtonElement | null;
  const finishBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-finish]'));

  if (!root || !viewport) return;
  const viewportEl = viewport;
  const glbPath = root.dataset.modelGlb || '';

  let controller: Viewer3dController | null = null;
  let isLoading = false;

  async function loadAndMount(): Promise<void> {
    if (controller || isLoading) return;
    isLoading = true;
    if (statusText) statusText.textContent = 'Inicializando motor 3D CROMOFORTE...';
    if (activateBtn) activateBtn.disabled = true;

    try {
      const mod = await import('./modules/viewer3d.lazy.js');
      controller = await mod.mountViewer3d(viewportEl, glbPath);
      overlay?.classList.add('is-hidden');
    } catch {
      if (statusText) {
        statusText.textContent =
          'Aceleração WebGL indisponível neste dispositivo. Consulte nossa galeria de alta definição acima.';
      }
      if (activateBtn) activateBtn.hidden = true;
    } finally {
      isLoading = false;
    }
  }

  activateBtn?.addEventListener('click', () => {
    void loadAndMount();
  });

  finishBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = (btn.dataset.finish || 'mirror_chrome') as FinishPresetKey;
      finishBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      if (!controller) {
        void loadAndMount().then(() => controller?.setFinish(preset));
      } else {
        controller.setFinish(preset);
      }
    });
  });

  resetBtn?.addEventListener('click', () => {
    controller?.resetCamera();
  });

  // Em desktop sem economia de dados, pre-carrega sob demanda apenas ao aproximar o scroll
  const isTouchPrimary = window.matchMedia('(pointer: coarse)').matches;
  const navConn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const saveData = Boolean(navConn?.saveData);

  if (!isTouchPrimary && !saveData && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        if (entries[0]?.isIntersecting) {
          obs.disconnect();
          void loadAndMount();
        }
      },
      { rootMargin: '180px 0px' }
    );
    observer.observe(root);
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
  initBeforeAfterComparator();
  initGalleryAndLightbox();
  initLazyViewer3d();
  initQuoteSimulator();
  initOrderTracker();
  registerServiceWorker();
});
