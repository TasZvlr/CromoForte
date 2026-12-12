import { FAQ_ITEMS } from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';

export function renderFaqSection(): string {
  const faqItemsHtml = FAQ_ITEMS.map(
    (faq, idx) => `<details class="faq-item" ${idx === 0 ? 'open' : ''} data-reveal="fade-up">
      <summary class="faq-question">
        <span>${escapeHtml(faq.question)}</span>
        <i data-lucide="chevron-down" aria-hidden="true"></i>
      </summary>
      <div class="faq-answer">
        <p>${escapeHtml(faq.answer)}</p>
      </div>
    </details>`
  ).join('\n');

  return `<!-- 10. PERGUNTAS FREQUENTES (FAQ) -->
    <section id="faq" class="section section--darker">
      <div class="container faq-container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">DÚVIDAS TÉCNICAS E PRAZOS</span>
          <h2 class="section-title">Perguntas Frequentes sobre Cromagem e Prazos</h2>
          <p class="section-subtitle">
            Orientações transparentes sobre prazo médio (14 a 30 dias úteis), materiais, cromo duro vs. decorativo, envio para todo o Brasil e conservação.
          </p>
        </div>

        <div class="faq-list">
          ${faqItemsHtml}
        </div>
      </div>
    </section>`;
}
