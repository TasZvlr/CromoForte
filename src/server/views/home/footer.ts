import { SITE_CONFIG } from '../../../config/site.js';
import { escapeHtml, renderLogo } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderHomeFooter(ctx: HomeRenderContext): string {
  const { company, whatsappHref } = ctx;

  const floatingWhatsappHtml = company.isWhatsappConfigured
    ? `<a
    href="${escapeHtml(whatsappHref)}"
    class="whatsapp-float"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Falar com a Cromoforte no WhatsApp ${escapeHtml(company.phoneDisplay)}"
  >
    <i data-lucide="message-circle" aria-hidden="true"></i>
    <span class="whatsapp-tooltip">WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
  </a>`
    : '';

  const mobileStickyCtaHtml = company.isWhatsappConfigured
    ? `<div class="mobile-cta-bar" role="region" aria-label="Ações rápidas de orçamento no celular">
    <a
      href="${escapeHtml(whatsappHref)}"
      class="mobile-cta-whatsapp"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Solicitar orçamento no WhatsApp ${escapeHtml(company.phoneDisplay)}"
    >
      <i data-lucide="message-circle" aria-hidden="true"></i>
      <span>Orçamento no WhatsApp</span>
    </a>
    <a href="#simulador" class="mobile-cta-simular" aria-label="Ir para o simulador de orçamento">
      <i data-lucide="sliders-horizontal" aria-hidden="true"></i>
      <span>Simular</span>
    </a>
  </div>`
    : '';

  return `<!-- 12. RODAPE UNICO CONSISTENTE -->
  <footer>
    <div class="container footer-inner">
      <div class="footer-brand">
        ${renderLogo('footer', company.logoUrl)}
        <span class="footer-slogan">Cromagem e Galvanoplastia em ${escapeHtml(company.cityRegion)} • WhatsApp ${escapeHtml(company.phoneDisplay)}</span>
      </div>

      <p class="footer-copy">© ${SITE_CONFIG.copyrightYear} Cromoforte. Todos os direitos reservados.</p>

      <nav class="footer-links" aria-label="Links rápidos do rodapé">
        <a href="#servicos">Serviços</a>
        <a href="#materiais">Materiais</a>
        <a href="#portfolio">Portfólio</a>
        <a href="#envio-nacional">Envio</a>
        <a href="#simulador">Orçamento</a>
        <a href="#rastreio">Rastreio</a>
      </nav>
    </div>
  </footer>

  ${floatingWhatsappHtml}
  ${mobileStickyCtaHtml}`;
}
