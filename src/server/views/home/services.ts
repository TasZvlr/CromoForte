import {
  AVERAGE_LEAD_TIME_LABEL,
  LEAD_TIME_PROCESS_SUMMARY,
  getServiceLeadTime,
} from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderServicesSection(ctx: HomeRenderContext): string {
  const servicesHtml = ctx.props.services
    .map((servico) => {
      const featuredClass = servico.isFeatured ? ' service-card--featured' : '';
      const badgeHtml = servico.isFeatured
        ? '<span class="service-badge">Destaque Industrial</span>'
        : '';
      const titulo = escapeHtml(servico.title);
      const descricao = escapeHtml(servico.description);
      const icone = escapeHtml(servico.iconName);
      const leadTime = escapeHtml(getServiceLeadTime(servico.slug));

      return `<article class="service-card${featuredClass}" data-reveal="fade-up">
        <div class="service-card-top">
          <div class="service-icon" aria-hidden="true">
            <i data-lucide="${icone}"></i>
          </div>
          ${badgeHtml}
        </div>
        <h3 class="service-title">${titulo}</h3>
        <div class="service-leadtime-row">
          <span class="service-leadtime">
            <i data-lucide="clock" aria-hidden="true"></i>
            <span>Prazo médio: ${leadTime}</span>
          </span>
        </div>
        <p class="service-description">${descricao}</p>
        <p class="service-quote-note">Orçamento sob análise da peça</p>
        <button type="button" class="service-cta" data-select-service="${titulo}">
          <span>Simular este serviço</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </button>
      </article>`;
    })
    .join('\n');

  return `<!-- 3. NOSSOS SERVICOS -->
    <section id="servicos" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">SOLUÇÕES GALVÂNICAS EM SALVADOR E BAHIA</span>
          <h2 class="section-title">Serviços de Cromagem em Salvador e Galvanoplastia</h2>
          <p class="section-subtitle">
            Processos eletroquímicos controlados para estética espelhada automotiva e alta resistência mecânica industrial, com recebimento em Salvador - BA e envio para todo o Brasil.
          </p>
        </div>

        <div class="services-leadtime-strip" data-reveal="fade-up">
          <div class="services-leadtime-strip-main">
            <i data-lucide="clock" aria-hidden="true"></i>
            <div>
              <strong>Prazo médio real: ${escapeHtml(AVERAGE_LEAD_TIME_LABEL)}</strong>
              <span>${escapeHtml(LEAD_TIME_PROCESS_SUMMARY)}</span>
            </div>
          </div>
          <span class="services-leadtime-strip-tag">Orçamento sob análise da peça</span>
        </div>

        <div class="services-grid">
          ${servicesHtml}
        </div>
      </div>
    </section>`;
}
