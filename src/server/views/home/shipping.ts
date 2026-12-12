import {
  AVERAGE_LEAD_TIME_LABEL,
  LEAD_TIME_PROCESS_SUMMARY,
  NATIONAL_SHIPPING_STEPS,
} from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderShippingSection(ctx: HomeRenderContext): string {
  const { company, shippingWhatsappHref } = ctx;

  const shippingStepsHtml = NATIONAL_SHIPPING_STEPS.map(
    (item) => `<article class="shipping-step-card" data-reveal="fade-up">
      <div class="shipping-step-top">
        <span class="shipping-step-num">${escapeHtml(item.step)}</span>
        <span class="shipping-step-icon" aria-hidden="true">
          <i data-lucide="${escapeHtml(item.icon)}"></i>
        </span>
      </div>
      <h3 class="shipping-step-title">${escapeHtml(item.title)}</h3>
      <p class="shipping-step-desc">${escapeHtml(item.description)}</p>
    </article>`
  ).join('\n');

  return `<!-- 6. FLUXO PARA CLIENTES DE OUTRAS CIDADES (CORREIOS E TRANSPORTADORAS) -->
    <section id="envio-nacional" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">LOGÍSTICA REGIONAL E NACIONAL</span>
          <h2 class="section-title">Envio Nacional — De Salvador e Bahia para Todo o Brasil</h2>
          <p class="section-subtitle">
            Operamos em ${escapeHtml(company.cityRegion)} e recebemos peças automotivas e industriais do interior da Bahia e de todo o Brasil via Correios e transportadoras.
          </p>
        </div>

        <div class="shipping-steps-grid">
          ${shippingStepsHtml}
        </div>

        <div class="shipping-cta-bar" data-reveal="fade-up">
          <div>
            <strong>Está fora de Salvador? Faça a pré-triagem gratuita antes de embalar.</strong>
            <p>Confirmamos a compatibilidade por foto e alinhamos o prazo médio de ${escapeHtml(AVERAGE_LEAD_TIME_LABEL)} em bancada (${escapeHtml(LEAD_TIME_PROCESS_SUMMARY.toLowerCase())}) mais o transporte.</p>
          </div>
          <div class="shipping-cta-buttons">
            <a href="#simulador" class="btn btn--primary btn--sm">
              <span>Iniciar Triagem Online</span>
              <i data-lucide="arrow-right" aria-hidden="true"></i>
            </a>
            <a
              href="${escapeHtml(shippingWhatsappHref)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn--secondary btn--sm"
            >
              <i data-lucide="message-circle" aria-hidden="true"></i>
              <span>Tirar Dúvida de Envio</span>
            </a>
          </div>
        </div>
      </div>
    </section>`;
}
