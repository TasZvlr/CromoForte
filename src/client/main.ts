import './styles/CROMOFORTE.css';
import { initBeforeAfterComparator } from './modules/beforeAfter.js';
import { initGalleryAndLightbox } from './modules/galleryFilter.js';
import { refreshIcons } from './modules/icons.js';
import { initNavigation } from './modules/navigation.js';
import { initOrderTracker } from './modules/orderTracker.js';
import { initQuoteSimulator } from './modules/quoteSimulator.js';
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
  initQuoteSimulator();
  initOrderTracker();
  registerServiceWorker();
});
