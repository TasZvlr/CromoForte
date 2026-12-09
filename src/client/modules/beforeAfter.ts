export interface PrefillQuoteDetail {
  partName?: string;
  serviceTitle?: string;
}

export function dispatchPrefillQuote(detail: PrefillQuoteDetail): void {
  window.dispatchEvent(new CustomEvent<PrefillQuoteDetail>('cromoforte:prefill-quote', { detail }));
}

export function initBeforeAfterComparator(): void {
  const stage = document.getElementById('ba-stage');
  const handle = document.getElementById('ba-handle');
  const beforeImg = document.getElementById('ba-img-before') as HTMLImageElement | null;
  const afterImg = document.getElementById('ba-img-after') as HTMLImageElement | null;
  const caseTitle = document.getElementById('ba-case-title');
  const caseCategory = document.getElementById('ba-case-category');
  const caseDesc = document.getElementById('ba-case-desc');
  const quoteSimilarBtn = document.getElementById('ba-quote-similar') as HTMLButtonElement | null;
  const caseButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ba-case]'));

  if (!stage || !handle) return;
  const stageEl = stage;
  const handleEl = handle;

  let currentPercent = 50;
  let isDragging = false;

  function setPosition(percent: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(percent * 10) / 10));
    currentPercent = clamped;
    stageEl.style.setProperty('--ba-pos', `${clamped}%`);
    handleEl.setAttribute('aria-valuenow', String(Math.round(clamped)));
    handleEl.setAttribute(
      'aria-valuetext',
      `${Math.round(clamped)}% antes, ${Math.round(100 - clamped)}% depois da cromagem`
    );
    stageEl.classList.toggle('ba-edge-left', clamped < 12);
    stageEl.classList.toggle('ba-edge-right', clamped > 88);
  }

  function updateFromClientX(clientX: number): void {
    const rect = stageEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPosition(ratio);
  }

  stageEl.addEventListener('pointerdown', (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    isDragging = true;
    stageEl.classList.add('is-dragging');
    try {
      stageEl.setPointerCapture(event.pointerId);
    } catch {
      // Fallback para navegadores sem pointer capture
    }
    updateFromClientX(event.clientX);
  });

  stageEl.addEventListener('pointermove', (event: PointerEvent) => {
    if (!isDragging) return;
    updateFromClientX(event.clientX);
  });

  function stopDrag(event: PointerEvent): void {
    if (!isDragging) return;
    isDragging = false;
    stageEl.classList.remove('is-dragging');
    try {
      if (stageEl.hasPointerCapture(event.pointerId)) {
        stageEl.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignora
    }
  }

  stageEl.addEventListener('pointerup', stopDrag);
  stageEl.addEventListener('pointercancel', stopDrag);

  handleEl.addEventListener('keydown', (event: KeyboardEvent) => {
    const step = event.shiftKey ? 15 : 5;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setPosition(currentPercent - step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setPosition(currentPercent + step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPosition(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPosition(100);
    }
  });

  caseButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      caseButtons.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });

      const beforeSrc = btn.dataset.before || '';
      const afterSrc = btn.dataset.after || '';
      const fallbackBefore = btn.dataset.fallbackBefore || '';
      const fallbackAfter = btn.dataset.fallbackAfter || '';
      const title = btn.dataset.title || '';
      const cat = btn.dataset.category || '';
      const desc = btn.dataset.description || '';

      if (beforeImg) {
        beforeImg.onerror = () => {
          beforeImg.onerror = null;
          if (fallbackBefore) beforeImg.src = fallbackBefore;
        };
        beforeImg.src = beforeSrc || fallbackBefore;
        beforeImg.alt = `${title} — Antes da cromagem`;
      }

      if (afterImg) {
        afterImg.onerror = () => {
          afterImg.onerror = null;
          if (fallbackAfter) afterImg.src = fallbackAfter;
        };
        afterImg.src = afterSrc || fallbackAfter;
        afterImg.alt = `${title} — Depois da cromagem Cromoforte`;
      }

      if (caseTitle) caseTitle.textContent = title;
      if (caseCategory) caseCategory.textContent = cat;
      if (caseDesc) caseDesc.textContent = desc;
      if (quoteSimilarBtn) quoteSimilarBtn.dataset.partRef = title;
      setPosition(50);
    });
  });

  quoteSimilarBtn?.addEventListener('click', () => {
    const refTitle = quoteSimilarBtn.dataset.partRef || caseTitle?.textContent || '';
    dispatchPrefillQuote({
      partName: refTitle ? `Peça semelhante a: ${refTitle}` : '',
    });
  });

  setPosition(50);
}
