import {
  ALLOWED_UPLOAD_MIMES,
  MAX_QUOTE_FILES,
  MAX_UPLOAD_FILE_BYTES,
} from '../../shared/constants.js';
import { quoteSimulatorSchema } from '../../shared/schemas.js';
import type { QuoteSubmissionResponseDto } from '../../shared/types.js';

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

export function initQuoteSimulator(): void {
  const form = document.getElementById('form-simulador') as HTMLFormElement | null;
  const serviceButtons = document.querySelectorAll<HTMLButtonElement>('[data-select-service]');
  const servicoSelect = document.getElementById('servico') as HTMLSelectElement | null;
  const simuladorSection = document.getElementById('simulador');
  const phoneInput = document.getElementById('customerPhone') as HTMLInputElement | null;
  const fileInput = document.getElementById('quote-photos') as HTMLInputElement | null;
  const previewList = document.getElementById('upload-preview-list');
  const feedbackEl = document.getElementById('simulator-feedback');
  const submitBtn = document.getElementById('btn-submit-quote') as HTMLButtonElement | null;
  const submitLabel = document.getElementById('btn-submit-quote-label');

  // Pre-selecao a partir dos cards de servico
  serviceButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const serviceName = button.getAttribute('data-select-service') || '';
      simuladorSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });

      if (servicoSelect && serviceName) {
        const optionMatch = Array.from(servicoSelect.options).find(
          (opt) => opt.value === serviceName
        );
        if (optionMatch) {
          servicoSelect.value = serviceName;
          servicoSelect.classList.remove('is-invalid');
          servicoSelect.classList.add('is-highlighted');
          window.setTimeout(() => servicoSelect.classList.remove('is-highlighted'), 1600);
        }
      }

      window.setTimeout(() => {
        const partInput = document.getElementById('partName') as HTMLInputElement | null;
        partInput?.focus({ preventScroll: true });
      }, 450);
    });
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

  fileInput?.addEventListener('change', () => {
    clearFeedback();
    const incoming = Array.from(fileInput.files ?? []);
    for (const f of incoming) {
      if (selectedFiles.length >= MAX_QUOTE_FILES) {
        showError(`Limite máximo de ${MAX_QUOTE_FILES} fotos atingido.`);
        break;
      }
      if (!allowedMimes.has(f.type)) {
        showError(`Formato não permitido (${f.name}). Use apenas JPEG, PNG ou WebP.`);
        continue;
      }
      if (f.size > MAX_UPLOAD_FILE_BYTES) {
        showError(`A foto "${f.name}" excede 5 MB.`);
        continue;
      }
      selectedFiles.push(f);
    }
    fileInput.value = '';
    renderFilePreviews();
  });

  const csrfInput = form.querySelector<HTMLInputElement>('input[name="csrf_token"]');

  async function ensureCsrfToken(): Promise<string> {
    if (csrfInput && csrfInput.value.trim() !== '') {
      return csrfInput.value.trim();
    }
    try {
      const res = await fetch('/api/csrf', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as { csrf_token?: string };
        if (data.csrf_token && csrfInput) {
          csrfInput.value = data.csrf_token;
          return data.csrf_token;
        }
      }
    } catch {
      // Tratado no submit
    }
    return csrfInput?.value.trim() || '';
  }

  function setLoading(loading: boolean): void {
    if (!submitBtn || !submitLabel) return;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitLabel.textContent = loading
      ? 'Registrando protocolo...'
      : 'Gerar Protocolo e Solicitar Orçamento';
  }

  form.addEventListener('submit', async (event: SubmitEvent) => {
    event.preventDefault();
    clearFeedback();

    const rawValues = {
      vehicleType:
        (document.getElementById('vehicleType') as HTMLSelectElement | null)?.value || '',
      partName: (document.getElementById('partName') as HTMLInputElement | null)?.value || '',
      serviceTitle: servicoSelect?.value || '',
      partCondition:
        (document.getElementById('partCondition') as HTMLSelectElement | null)?.value || '',
      customerName:
        (document.getElementById('customerName') as HTMLInputElement | null)?.value || '',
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

    setLoading(true);

    try {
      const csrfToken = await ensureCsrfToken();
      const fd = new FormData();
      fd.set('csrf_token', csrfToken);
      fd.set('vehicleType', rawValues.vehicleType);
      fd.set('partName', rawValues.partName);
      fd.set('serviceTitle', rawValues.serviceTitle);
      fd.set('partCondition', rawValues.partCondition);
      fd.set('customerName', rawValues.customerName);
      fd.set('customerEmail', rawValues.customerEmail);
      fd.set('customerPhone', rawValues.customerPhone);
      fd.set('notes', rawValues.notes);
      fd.set('websiteHp', rawValues.websiteHp);

      for (const file of selectedFiles) {
        fd.append('photos', file);
      }

      const response = await fetch('/api/quotes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-CSRF-Token': csrfToken,
        },
        body: fd,
      });

      const payload = (await response.json()) as QuoteSubmissionResponseDto;

      if (!response.ok || !payload.success) {
        showError(payload.message || 'Não foi possível concluir o envio no momento.');
        return;
      }

      const submittedPhoneLast4 = rawValues.customerPhone.replace(/\D+/g, '').slice(-4);
      form.reset();
      if (csrfInput) csrfInput.value = csrfToken;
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
          copyBtn.textContent = 'Copiar Código';
          copyBtn.addEventListener('click', () => {
            void navigator.clipboard?.writeText(code).then(() => {
              copyBtn.textContent = 'Código Copiado!';
            });
          });

          const trackNowBtn = document.createElement('button');
          trackNowBtn.type = 'button';
          trackNowBtn.className = 'btn btn--primary btn--sm';
          trackNowBtn.textContent = 'Consultar Rastreio Agora';
          trackNowBtn.addEventListener('click', () => {
            const trackCodeEl = document.getElementById('track-code') as HTMLInputElement | null;
            const trackVerEl = document.getElementById('track-verifier') as HTMLInputElement | null;
            const trackFormEl = document.getElementById('form-rastreio') as HTMLFormElement | null;
            if (trackCodeEl) trackCodeEl.value = code;
            if (trackVerEl) trackVerEl.value = submittedPhoneLast4;
            document.getElementById('rastreio')?.scrollIntoView({ behavior: 'smooth' });
            trackFormEl?.requestSubmit();
          });

          actionsWrap.append(copyBtn, trackNowBtn);

          if (payload.isWhatsappConfigured && payload.whatsappUrl) {
            const waAnchor = document.createElement('a');
            waAnchor.href = payload.whatsappUrl;
            waAnchor.target = '_blank';
            waAnchor.rel = 'noopener noreferrer';
            waAnchor.className = 'btn btn--secondary btn--sm';
            waAnchor.textContent = 'Enviar Resumo no WhatsApp';
            actionsWrap.appendChild(waAnchor);

            // Tenta abrir em nova aba mantendo o link de fallback visivel
            window.open(payload.whatsappUrl, '_blank', 'noopener,noreferrer');
          }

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
