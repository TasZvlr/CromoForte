import { SITE_CONFIG } from '../../../config/site.js';
import { AVERAGE_LEAD_TIME_LABEL } from '../../../shared/constants.js';
import { escapeHtml, renderLogo } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderHeroSection(ctx: HomeRenderContext): string {
  const { company, whatsappHref } = ctx;

  return `<!-- 2. HERO SECTION -->
    <section id="inicio">
      <div class="container hero-content" data-reveal="fade-up">
        <div class="hero-emblem">
          ${renderLogo('hero', company.logoUrl)}
        </div>

        <div class="hero-badge">
          <i data-lucide="map-pin" aria-hidden="true"></i>
          <span>${escapeHtml(company.cityRegion)}${company.acceptsNationalShipping ? ' • Envio para todo o Brasil via Correios e Transportadoras' : ''}</span>
        </div>

        <h1 class="hero-title">
          <span class="hero-title-brand">Cromoforte</span>
          <span class="hero-title-sub">Cromagem em Salvador e Galvanoplastia na Bahia</span>
        </h1>

        <p class="hero-slogan">${escapeHtml(SITE_CONFIG.slogan)}</p>

        <p class="hero-description">
          Referência técnica em <strong>cromagem em Salvador</strong> e <strong>galvanoplastia em Salvador e Bahia</strong>: executamos <strong>cromagem decorativa espelhada</strong>, <strong>cromo duro industrial</strong> e recuperação metalúrgica de peças em aço, inox, latão, cobre, zamac, alumínio e ABS — com atendimento local e recebimento de todo o Brasil.
        </p>

        <div class="hero-actions">
          <a href="#simulador" class="btn btn--primary">
            <span>Simular Orçamento com Fotos</span>
            <i data-lucide="arrow-right" aria-hidden="true"></i>
          </a>
          <a
            href="${escapeHtml(whatsappHref)}"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn--secondary"
          >
            <i data-lucide="message-circle" aria-hidden="true"></i>
            <span>WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
          </a>
        </div>

        <div class="hero-quick-track">
          <a href="#rastreio" class="hero-track-link">
            <i data-lucide="package-check" aria-hidden="true"></i>
            <span>Já enviou sua peça? Acompanhe seu protocolo CF-XXXX-XXXX</span>
          </a>
        </div>

        <div class="hero-pillars" aria-label="Pilares operacionais da Cromoforte">
          <div class="hero-pillar">
            <strong>Restauração &amp; Custom</strong>
            <span>Carros clássicos, motos, rodas e emblemas</span>
          </div>
          <div class="hero-pillar">
            <strong>Cromo Duro B2B</strong>
            <span>Hastes, cilindros hidráulicos, eixos e moldes</span>
          </div>
          <div class="hero-pillar">
            <strong>Prazo ${escapeHtml(AVERAGE_LEAD_TIME_LABEL)}</strong>
            <span>Descromo, polimento espelhado e banhos Cu-Ni-Cr</span>
          </div>
          <div class="hero-pillar">
            <strong>6 Etapas Rastreadas</strong>
            <span>Consulta online transparente com código único</span>
          </div>
        </div>
      </div>
    </section>`;
}
