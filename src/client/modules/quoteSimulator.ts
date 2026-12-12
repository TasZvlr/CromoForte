import {
  ALLOWED_UPLOAD_MIMES,
  MAX_COMBINED_QUOTE_UPLOAD_BYTES,
  MAX_QUOTE_FILES,
  MAX_UPLOAD_FILE_BYTES,
  SUBSTRATE_MATERIALS,
} from '../../shared/constants.js';
import { quoteSimulatorSchema } from '../../shared/schemas.js';
import type { QuoteSubmissionResponseDto } from '../../shared/types.js';
import type { PrefillQuoteDetail } from './beforeAfter.js';
import { optimizeImageForUpload } from './imageOptimize.js';

export function formatPhoneBR(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

function getCombinedBytes(files: readonly File[]): number {
  return files.reduce((sum, f) => sum + f.size, 0);
}

function formatMegabytesPtBr(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2).replace('.', ',');
}

async function fitFilesWithinCombinedBudget(
  files: File[]
): Promise<{ files: File[]; fits: boolean; totalBytes: number }> {
  let current = [...files];
  let totalBytes = getCombinedBytes(current);
  if (totalBytes <= MAX_COMBINED_QUOTE_UPLOAD_BYTES) {
    return { files: current, fits: true, totalBytes };
  }

  const compressionPasses: ReadonlyArray<{ maxDim: number; quality: number }> = [
    { maxDim: 1280, quality: 0.72 },
    { maxDim: 1024, quality: 0.6 },
  ];

  for (const pass of compressionPasses) {
    current = await Promise.all(
      current.map((file) =>
        optimizeImageForUpload(file, {
          maxDim: pass.maxDim,
          quality: pass.quality,
          forceReencode: true,
        })
      )
    );
    totalBytes = getCombinedBytes(current);
    if (totalBytes <= MAX_COMBINED_QUOTE_UPLOAD_BYTES) {
      return { files: current, fits: true, totalBytes };
    }
  }

  return { files: current, fits: false, totalBytes };
}

export function initQuoteSimulator(): void {
  const form = document.getElementById('form-simulador') as HTMLFormElement | null;
  const serviceButtons = document.querySelectorAll<HTMLButtonElement>('[data-select-service]');
  const materialButtons = document.querySelectorAll<HTMLButtonElement>('[data-select-material]');
  const servicoSelect = document.getElementById('servico') as HTMLSelectElement | null;
  const materialSelect = document.getElementById('substrateMaterial') as HTMLSelectElement | null;
  const materialTipText = document.getElementById('material-live-tip-text');
  const conditionSelect = document.getElementById('partCondition') as HTMLSelectElement | null;
  const conditionCards = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-pick-condition]')
  );
  const segmentRadios = Array.from(
    document.querySelectorAll<HTMLInputElement>('input[name="customerSegment"]')
  );
  const b2bExtraRow = document.getElementById('b2b-extra-row');
  const vehicleSelect = document.getElementById('vehicleType') as HTMLSelectElement | null;
  const partInput = document.getElementById('partName') as HTMLInputElement | null;
  const simuladorSection = document.getElementById('simulador');
  const phoneInput = document.getElementById('customerPhone') as HTMLInputElement | null;
  const fileInput = document.getElementById('quote-photos') as HTMLInputElement | null;
  const previewList = document.getElementById('upload-preview-list');
  const feedbackEl = document.getElementById('simulator-feedback');
  const submitBtn = document.getElementById('btn-submit-quote') as HTMLButtonElement | null;
  const submitLabel = document.getElementById('btn-submit-quote-label');

  function highlightField(el: HTMLElement | null): void {
    if (!el) return;
    el.classList.remove('is-invalid');
    el.classList.add('is-highlighted');
    window.setTimeout(() => el.classList.remove('is-highlighted'), 1600);
  }

  function selectServiceByTitle(serviceName: string): void {
    if (!servicoSelect || !serviceName) return;
    const optionMatch = Array.from(servicoSelect.options).find((opt) => opt.value === serviceName);
    if (optionMatch) {
      servicoSelect.value = serviceName;
      highlightField(servicoSelect);
    }
  }

  // 1. Pre-selecao a partir dos cards de servico
  serviceButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const serviceName = button.getAttribute('data-select-service') || '';
      simuladorSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      selectServiceByTitle(serviceName);
      window.setTimeout(() => partInput?.focus({ preventScroll: true }), 450);
    });
  });

  // 2. Pre-selecao a partir da Matriz de Materiais
  function updateMaterialLiveTip(): void {
    if (!materialSelect || !materialTipText) return;
    const found = SUBSTRATE_MATERIALS.find((m) => m.value === materialSelect.value);
    if (found) {
      materialTipText.textContent = `${found.compatibilityBadge}: ${found.technicalNote}`;
    }
  }

  materialSelect?.addEventListener('change', updateMaterialLiveTip);
  updateMaterialLiveTip();

  materialButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const matVal = btn.getAttribute('data-select-material') || '';
      simuladorSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (materialSelect && matVal) {
        materialSelect.value = matVal;
        updateMaterialLiveTip();
        highlightField(materialSelect);
      }
      window.setTimeout(() => partInput?.focus({ preventScroll: true }), 450);
    });
  });

  // 3. Pre-preenchimento a partir da Galeria / Antes e Depois
  window.addEventListener('cromoforte:prefill-quote', (ev: Event) => {
    const customEv = ev as CustomEvent<PrefillQuoteDetail>;
    const detail = customEv.detail;
    simuladorSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (detail.serviceTitle) {
      selectServiceByTitle(detail.serviceTitle);
    }
    if (detail.partName && partInput) {
      partInput.value = detail.partName;
      highlightField(partInput);
    }
    window.setTimeout(() => partInput?.focus({ preventScroll: true }), 450);
  });

  // 4. Alternancia de Perfil Automotivo/Particular vs Industrial B2B
  segmentRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      segmentRadios.forEach((r) => {
        r.closest('.segment-pill')?.classList.toggle('is-selected', r.checked);
      });
      const isB2b = radio.value === 'industrial_b2b' && radio.checked;
      if (b2bExtraRow) {
        b2bExtraRow.hidden = !isB2b;
      }
      if (isB2b && vehicleSelect && !vehicleSelect.value) {
        vehicleSelect.value = 'industrial_outro';
      }
    });
  });

  // 5. Sincronizacao do Guia Visual de Estado da Peca
  function syncConditionCards(selectedValue: string): void {
    conditionCards.forEach((card) => {
      const match = card.dataset.pickCondition === selectedValue;
      card.classList.toggle('is-selected', match);
      card.setAttribute('aria-pressed', String(match));
    });
  }

  conditionCards.forEach((card) => {
    card.addEventListener('click', () => {
      const val = card.dataset.pickCondition || '';
      if (conditionSelect && val) {
        conditionSelect.value = val;
        conditionSelect.classList.remove('is-invalid');
        syncConditionCards(val);
      }
    });
  });

  conditionSelect?.addEventListener('change', () => {
    syncConditionCards(conditionSelect.value);
  });

  phoneInput?.addEventListener('input', () => {
    phoneInput.value = formatPhoneBR(phoneInput.value);
  });

  if (!form) return;

  let selectedFiles: File[] = [];
  const allowedMimes = new Set<string>(ALLOWED_UPLOAD_MIMES);

  function renderFilePreviews(): void {
    if (!previewList) return;
    previewList.textContent = '';

    selectedFiles.forEach((file, idx) => {
      const pill = document.createElement('span');
      pill.className = 'upload-preview-item';

      const label = document.createElement('span');
      const kb = Math.max(1, Math.round(file.size / 1024));
      label.textContent = `${file.name} (${kb} KB)`;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'upload-preview-remove';
      removeBtn.setAttribute('aria-label', `Remover arquivo ${file.name}`);
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        selectedFiles = selectedFiles.filter((_, i) => i !== idx);
        clearFeedback();
        renderFilePreviews();
      });

      pill.append(label, removeBtn);
      previewList.appendChild(pill);
    });
  }

  function showError(message: string): void {
    if (!feedbackEl) return;
    feedbackEl.className = 'form-feedback is-visible form-feedback--error';
    feedbackEl.textContent = message;
  }

  function clearFeedback(): void {
    if (!feedbackEl) return;
    feedbackEl.className = 'form-feedback';
    feedbackEl.textContent = '';
  }

  fileInput?.addEventListener('change', async () => {
    clearFeedback();
    const incoming = Array.from(fileInput.files ?? []);
    fileInput.value = '';

    for (const rawFile of incoming) {
      if (selectedFiles.length >= MAX_QUOTE_FILES) {
        showError(`Limite máximo de ${MAX_QUOTE_FILES} fotos atingido.`);
        break;
      }
      if (!allowedMimes.has(rawFile.type)) {
        showError(`Formato não permitido (${rawFile.name}). Use apenas JPEG, PNG ou WebP.`);
        continue;
      }
      if (rawFile.size > 15 * 1024 * 1024) {
        showError(`A foto "${rawFile.name}" é muito grande (máximo 15 MB antes da otimização).`);
        continue;
      }

      const optimized = await optimizeImageForUpload(rawFile);
      if (optimized.size > MAX_UPLOAD_FILE_BYTES) {
        showError(`A foto "${rawFile.name}" excede 4 MB mesmo após otimização.`);
        continue;
      }

      const candidateList = [...selectedFiles, optimized];
      const budgetResult = await fitFilesWithinCombinedBudget(candidateList);
      if (!budgetResult.fits) {
        showError(
          `As fotos juntas ultrapassam o limite combinado de 3,8 MB (${formatMegabytesPtBr(budgetResult.totalBytes)} MB). Remova uma foto ou selecione imagens menores.`
        );
        continue;
      }

      selectedFiles = budgetResult.files;
    }
    renderFilePreviews();
  });

  const csrfInput = form.querySelector<HTMLInputElement>('input[name="csrf_token"]');

  async function refreshCsrfToken(): Promise<string> {
    try {
      const res = await fetch('/api/csrf', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as { csrf_token?: string };
        if (data.csrf_token) {
          if (csrfInput) csrfInput.value = data.csrf_token;
          return data.csrf_token;
        }
      }
    } catch {
      // Tratado no submit
    }
    return csrfInput?.value.trim() || '';
  }

  async function ensureCsrfToken(): Promise<string> {
    if (csrfInput && csrfInput.value.trim() !== '') {
      return csrfInput.value.trim();
    }
    return refreshCsrfToken();
  }

  function setLoading(loading: boolean): void {
    if (!submitBtn || !submitLabel) return;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitLabel.textContent = loading
      ? 'Registrando pedido e fotos...'
      : 'Registrar Pedido e Abrir Resumo no WhatsApp';
  }

  form.addEventListener('submit', async (event: SubmitEvent) => {
    event.preventDefault();
    clearFeedback();

    const activeSegment =
      segmentRadios.find((r) => r.checked)?.value || 'automotivo_particular';

    const rawValues = {
      customerSegment: activeSegment,
      companyDocument:
        (document.getElementById('companyDocument') as HTMLInputElement | null)?.value || '',
      vehicleType: vehicleSelect?.value || '',
      partName: partInput?.value || '',
      substrateMaterial: materialSelect?.value || 'nao_sei',
      serviceTitle: servicoSelect?.value || '',
      partCondition: conditionSelect?.value || '',
      customerName:
        (document.getElementById('customerName') as HTMLInputElement | null)?.value || '',
      cityState: (document.getElementById('cityState') as HTMLInputElement | null)?.value || '',
      customerEmail:
        (document.getElementById('customerEmail') as HTMLInputElement | null)?.value || '',
      customerPhone: phoneInput?.value || '',
      notes: (document.getElementById('notes') as HTMLTextAreaElement | null)?.value || '',
      websiteHp:
        (document.getElementById('website_hp') as HTMLInputElement | null)?.value || '',
    };

    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

    const validation = quoteSimulatorSchema.safeParse(rawValues);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      const fieldName = String(firstIssue?.path[0] ?? '');
      const fieldEl =
        fieldName === 'serviceTitle'
          ? servicoSelect
          : (document.getElementById(fieldName) as HTMLElement | null);
      fieldEl?.classList.add('is-invalid');
      fieldEl?.focus();
      showError(firstIssue?.message ?? 'Verifique os campos obrigatórios.');
      return;
    }

    if (selectedFiles.length > 0) {
      const budgetResult = await fitFilesWithinCombinedBudget(selectedFiles);
      selectedFiles = budgetResult.files;
      renderFilePreviews();
      if (!budgetResult.fits) {
        showError(
          `As fotos selecionadas totalizam ${formatMegabytesPtBr(budgetResult.totalBytes)} MB e excedem o limite combinado de 3,8 MB. Remova uma foto antes de enviar.`
        );
        return;
      }
    }

    const buildFormData = (token: string): FormData => {
      const fd = new FormData();
      fd.set('csrf_token', token);
      fd.set('customerSegment', rawValues.customerSegment);
      fd.set('companyDocument', rawValues.companyDocument);
      fd.set('vehicleType', rawValues.vehicleType);
      fd.set('partName', rawValues.partName);
      fd.set('substrateMaterial', rawValues.substrateMaterial);
      fd.set('serviceTitle', rawValues.serviceTitle);
      fd.set('partCondition', rawValues.partCondition);
      fd.set('customerName', rawValues.customerName);
      fd.set('cityState', rawValues.cityState);
      fd.set('customerEmail', rawValues.customerEmail);
      fd.set('customerPhone', rawValues.customerPhone);
      fd.set('notes', rawValues.notes);
      fd.set('websiteHp', rawValues.websiteHp);

      for (const file of selectedFiles) {
        fd.append('photos', file);
      }
      return fd;
    };

    const postQuote = (token: string): Promise<Response> =>
      fetch('/api/quotes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-CSRF-Token': token,
        },
        body: buildFormData(token),
      });

    setLoading(true);

    try {
      let csrfToken = await ensureCsrfToken();
      let response = await postQuote(csrfToken);

      // Auto-retry 1x em caso de 403 por token CSRF expirado
      if (response.status === 403) {
        const freshToken = await refreshCsrfToken();
        if (freshToken) {
          csrfToken = freshToken;
          response = await postQuote(csrfToken);
        }
      }

      const payload = (await response.json()) as QuoteSubmissionResponseDto;

      if (!response.ok || !payload.success) {
        showError(payload.message || 'Não foi possível concluir o envio no momento.');
        return;
      }

      const submittedPhoneLast4 = rawValues.customerPhone.replace(/\D+/g, '').slice(-4);
      form.reset();
      if (csrfInput) csrfInput.value = csrfToken;
      const cityInput = document.getElementById('cityState') as HTMLInputElement | null;
      if (cityInput) cityInput.value = 'Salvador - BA';
      syncConditionCards('');
      updateMaterialLiveTip();
      segmentRadios.forEach((r, idx) => {
        r.checked = idx === 0;
        r.closest('.segment-pill')?.classList.toggle('is-selected', idx === 0);
      });
      if (b2bExtraRow) b2bExtraRow.hidden = true;
      selectedFiles = [];
      renderFilePreviews();

      if (feedbackEl) {
        feedbackEl.className = 'form-feedback is-visible form-feedback--success';
        feedbackEl.textContent = '';

        const msgP = document.createElement('p');
        msgP.textContent = payload.message;
        feedbackEl.appendChild(msgP);

        if (payload.trackingCode) {
          const code = payload.trackingCode;
          const box = document.createElement('div');
          box.className = 'protocol-box';

          const codeSpan = document.createElement('span');
          codeSpan.className = 'protocol-code';
          codeSpan.textContent = code;

          const actionsWrap = document.createElement('div');
          actionsWrap.style.display = 'flex';
          actionsWrap.style.flexWrap = 'wrap';
          actionsWrap.style.gap = '0.5rem';

          const copyBtn = document.createElement('button');
          copyBtn.type = 'button';
          copyBtn.className = 'btn btn--secondary btn--sm';
          copyBtn.textContent = 'Copiar Protocolo';
          copyBtn.addEventListener('click', () => {
            void navigator.clipboard?.writeText(code).then(() => {
              copyBtn.textContent = 'Copiado!';
            });
          });

          const trackNowBtn = document.createElement('button');
          trackNowBtn.type = 'button';
          trackNowBtn.className = 'btn btn--secondary btn--sm';
          trackNowBtn.textContent = 'Ver Linha do Tempo';
          trackNowBtn.addEventListener('click', () => {
            const trackCodeEl = document.getElementById('track-code') as HTMLInputElement | null;
            const trackVerEl = document.getElementById('track-verifier') as HTMLInputElement | null;
            const trackFormEl = document.getElementById('form-rastreio') as HTMLFormElement | null;
            if (trackCodeEl) trackCodeEl.value = code;
            if (trackVerEl) trackVerEl.value = submittedPhoneLast4;
            document.getElementById('rastreio')?.scrollIntoView({ behavior: 'smooth' });
            trackFormEl?.requestSubmit();
          });

          if (payload.isWhatsappConfigured && payload.whatsappUrl) {
            const waAnchor = document.createElement('a');
            waAnchor.href = payload.whatsappUrl;
            waAnchor.target = '_blank';
            waAnchor.rel = 'noopener noreferrer';
            waAnchor.className = 'btn btn--primary btn--sm';
            waAnchor.textContent = 'Abrir Conversa no WhatsApp';
            actionsWrap.appendChild(waAnchor);

            window.open(payload.whatsappUrl, '_blank', 'noopener,noreferrer');
          }

          actionsWrap.append(copyBtn, trackNowBtn);
          box.append(codeSpan, actionsWrap);
          feedbackEl.appendChild(box);
        }
      }
    } catch {
      showError('Falha de conexão com o servidor. Verifique sua rede e tente novamente.');
    } finally {
      setLoading(false);
    }
  });
}
