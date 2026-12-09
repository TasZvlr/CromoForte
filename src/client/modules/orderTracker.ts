import { ORDER_STAGES } from '../../shared/constants.js';
import { orderTrackQuerySchema } from '../../shared/schemas.js';
import type { OrderTrackResponseDto, PublicTrackedOrderDto } from '../../shared/types.js';

function formatTrackingInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const withoutPrefix = clean.startsWith('CF') ? clean.slice(2) : clean;
  if (clean.length === 0) return '';
  if (clean === 'C' || clean === 'CF') return clean;
  const part1 = withoutPrefix.slice(0, 4);
  const part2 = withoutPrefix.slice(4, 8);
  return part2 ? `CF-${part1}-${part2}` : `CF-${part1}`;
}

function formatDateTimePtBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function initOrderTracker(): void {
  const form = document.getElementById('form-rastreio') as HTMLFormElement | null;
  const codeInput = document.getElementById('track-code') as HTMLInputElement | null;
  const verifierInput = document.getElementById('track-verifier') as HTMLInputElement | null;
  const submitBtn = document.getElementById('btn-track-submit') as HTMLButtonElement | null;
  const feedbackEl = document.getElementById('tracker-feedback');
  const resultEl = document.getElementById('tracker-result');
  const carePanel = document.getElementById('care-warranty-panel') as HTMLDetailsElement | null;

  codeInput?.addEventListener('input', () => {
    codeInput.value = formatTrackingInput(codeInput.value);
  });

  if (!form || !resultEl) return;
  const containerEl = resultEl;

  function showError(msg: string): void {
    containerEl.hidden = true;
    if (!feedbackEl) return;
    feedbackEl.className = 'form-feedback is-visible form-feedback--error';
    feedbackEl.textContent = msg;
  }

  function clearError(): void {
    if (!feedbackEl) return;
    feedbackEl.className = 'form-feedback';
    feedbackEl.textContent = '';
  }

  function renderTrackedOrder(order: PublicTrackedOrderDto): void {
    containerEl.textContent = '';
    containerEl.hidden = false;

    const summary = document.createElement('div');
    summary.className = 'tracker-summary';

    const leftDiv = document.createElement('div');
    const codeBadge = document.createElement('span');
    codeBadge.className = 'protocol-code';
    codeBadge.textContent = order.trackingCode;

    const partTitle = document.createElement('h3');
    partTitle.className = 'service-title';
    partTitle.style.margin = '0.35rem 0 0.15rem';
    partTitle.textContent = order.partSummary;

    const srvText = document.createElement('p');
    srvText.style.fontSize = '0.88rem';
    srvText.style.color = 'var(--text-gray)';
    srvText.textContent = `Serviço: ${order.serviceTitle}`;

    leftDiv.append(codeBadge, partTitle, srvText);

    const rightDiv = document.createElement('div');
    rightDiv.style.display = 'flex';
    rightDiv.style.flexDirection = 'column';
    rightDiv.style.alignItems = 'flex-end';
    rightDiv.style.gap = '0.35rem';

    const currentLabel = document.createElement('span');
    currentLabel.className = 'hero-badge';
    currentLabel.style.marginBottom = '0';
    currentLabel.textContent = `Etapa ${order.currentStage}/6 • ${order.currentStageLabel}`;

    const updatedSmall = document.createElement('p');
    updatedSmall.style.fontSize = '0.78rem';
    updatedSmall.style.color = 'var(--text-gray)';
    updatedSmall.textContent = `Última atualização: ${formatDateTimePtBr(order.updatedAt)}`;

    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'btn btn--secondary btn--sm';
    printBtn.textContent = 'Imprimir Comprovante';
    printBtn.addEventListener('click', () => {
      if (carePanel) carePanel.open = true;
      window.print();
    });

    rightDiv.append(currentLabel, updatedSmall, printBtn);
    summary.append(leftDiv, rightDiv);
    containerEl.appendChild(summary);

    // Destaque automatico de conclusao e abertura do manual pos-cromagem nas etapas 5 e 6
    if (order.currentStage >= 5) {
      const readyNotice = document.createElement('div');
      readyNotice.className = 'form-feedback is-visible form-feedback--success';
      readyNotice.textContent =
        order.currentStage === 6
          ? 'Sua peça está pronta para retirada ou despacho! Confira abaixo o Manual de Cuidados Pós-Cromagem e Proteção contra Maresia.'
          : 'Banho finalizado com sucesso! Confira abaixo as recomendações técnicas de conservação e garantia da Cromoforte.';
      containerEl.appendChild(readyNotice);
      if (carePanel) {
        carePanel.open = true;
      }
    }

    const historyByStage = new Map<number, { createdAt: string; publicNote: string | null }>();
    for (const h of order.history) {
      historyByStage.set(h.stage, { createdAt: h.createdAt, publicNote: h.publicNote });
    }

    const list = document.createElement('ol');
    list.className = 'timeline-list';

    for (const stageDef of ORDER_STAGES) {
      const li = document.createElement('li');
      const isCompleted = stageDef.stage < order.currentStage;
      const isCurrent = stageDef.stage === order.currentStage;

      li.className = `timeline-step${isCompleted ? ' is-completed' : ''}${isCurrent ? ' is-current' : ''}`;

      const dot = document.createElement('span');
      dot.className = 'timeline-dot';
      dot.textContent = isCompleted ? '✓' : String(stageDef.stage);

      const body = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'timeline-title';
      title.textContent = `${stageDef.stage}. ${stageDef.label}`;
      body.appendChild(title);

      const recorded = historyByStage.get(stageDef.stage);
      if (recorded) {
        const timeEl = document.createElement('div');
        timeEl.className = 'timeline-time';
        timeEl.textContent = `Registrado em ${formatDateTimePtBr(recorded.createdAt)}`;
        body.appendChild(timeEl);

        if (recorded.publicNote) {
          const noteEl = document.createElement('p');
          noteEl.className = 'timeline-note';
          noteEl.textContent = recorded.publicNote;
          body.appendChild(noteEl);
        }
      }

      li.append(dot, body);
      list.appendChild(li);
    }

    containerEl.appendChild(list);
  }

  form.addEventListener('submit', async (event: SubmitEvent) => {
    event.preventDefault();
    clearError();

    const parsed = orderTrackQuerySchema.safeParse({
      trackingCode: codeInput?.value || '',
      verifier: verifierInput?.value || '',
    });

    if (!parsed.success) {
      showError(parsed.error.issues[0]?.message ?? 'Preencha o código e a verificação.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('is-loading');
    }

    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });

      const data = (await res.json()) as OrderTrackResponseDto;
      if (!res.ok || !data.success || !data.order) {
        showError(data.message || 'Pedido não encontrado.');
        return;
      }

      renderTrackedOrder(data.order);
    } catch {
      showError('Falha ao consultar o servidor. Verifique sua conexão.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('is-loading');
      }
    }
  });
}
