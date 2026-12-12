import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderContactSection(ctx: HomeRenderContext): string {
  const { company, whatsappHref } = ctx;

  const locationDisplayHtml = company.isAddressConfigured
    ? `<span class="contact-info-value">${escapeHtml(company.address)} — ${escapeHtml(company.cityRegion)}</span>`
    : `<span class="contact-info-value">${escapeHtml(company.cityRegion)} <small class="contact-subnote">Recebimento presencial sob agendamento e despacho nacional via Correios/transportadora</small></span>`;

  const phoneValueHtml = company.isWhatsappConfigured
    ? `<a href="${escapeHtml(whatsappHref)}" target="_blank" rel="noopener noreferrer" class="contact-info-value contact-info-value--highlight">${escapeHtml(company.phoneDisplay)} (Telefone e WhatsApp)</a>`
    : `<span class="contact-info-value">${escapeHtml(company.phoneDisplay)}</span>`;

  // Mantem o card de e-mail preservado (e-mail corporativo quando configurado ou acesso ao canal online/e-mail)
  const emailItemHtml = company.isEmailConfigured
    ? `<li class="contact-info-item">
        <span class="contact-icon-box" aria-hidden="true">
          <i data-lucide="mail"></i>
        </span>
        <div>
          <span class="contact-info-label">E-mail Corporativo</span>
          <a href="mailto:${escapeHtml(company.email)}" class="contact-info-value">${escapeHtml(company.email)}</a>
        </div>
      </li>`
    : `<li class="contact-info-item">
        <span class="contact-icon-box" aria-hidden="true">
          <i data-lucide="mail"></i>
        </span>
        <div>
          <span class="contact-info-label">E-mail &amp; Triagem Técnica Online</span>
          <a href="#simulador" class="contact-info-value">Envie fotos, medidas e seu e-mail opcional direto pelo Simulador de Orçamento</a>
        </div>
      </li>`;

  const hoursValueHtml = company.isBusinessHoursConfigured
    ? `<span class="contact-info-value">${escapeHtml(company.businessHours)}</span>`
    : `<span class="contact-info-value">Atendimento comercial via WhatsApp ${escapeHtml(company.phoneDisplay)}</span>`;

  return `<!-- 11. CONTATO INSTITUCIONAL -->
    <section id="contato" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ATENDIMENTO DIRETO</span>
          <h2 class="section-title">Atendimento Cromoforte em Salvador - BA</h2>
          <p class="section-subtitle">
            Canais oficiais para cromagem em Salvador, cotações industriais na Bahia e envio de peças de todo o Brasil.
          </p>
        </div>

        <div class="contact-grid" data-reveal="fade-up">
          <div class="panel-card contact-card">
            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="phone"></i>
                </span>
                <div>
                  <span class="contact-info-label">Telefone &amp; WhatsApp Oficial</span>
                  ${phoneValueHtml}
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="map-pin"></i>
                </span>
                <div>
                  <span class="contact-info-label">Localização &amp; Recebimento</span>
                  ${locationDisplayHtml}
                </div>
              </li>
            </ul>
          </div>

          <div class="panel-card contact-card">
            <ul class="contact-info-list">
              ${emailItemHtml}

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="clock"></i>
                </span>
                <div>
                  <span class="contact-info-label">Atendimento</span>
                  ${hoursValueHtml}
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>`;
}
