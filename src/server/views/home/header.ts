import { renderLogo } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderHomeHeader(ctx: HomeRenderContext): string {
  return `<!-- 1. CABECALHO FIXO -->
  <header id="cabecalho">
    <div class="container header-inner">
      <a href="#inicio" class="brand-link" aria-label="Cromoforte - Início">
        ${renderLogo('header', ctx.company.logoUrl)}
      </a>

      <nav id="nav-principal" aria-label="Navegação principal">
        <ul class="nav-list">
          <li><a href="#inicio" class="nav-link active">Início</a></li>
          <li><a href="#servicos" class="nav-link">Serviços</a></li>
          <li><a href="#materiais" class="nav-link">Materiais</a></li>
          <li><a href="#portfolio" class="nav-link">Portfólio</a></li>
          <li><a href="#envio-nacional" class="nav-link">Envio</a></li>
          <li><a href="#simulador" class="nav-link">Orçamento</a></li>
          <li><a href="#rastreio" class="nav-link">Rastreio</a></li>
          <li><a href="#faq" class="nav-link">FAQ</a></li>
          <li><a href="#contato" class="nav-link">Contato</a></li>
        </ul>
      </nav>

      <div class="header-actions">
        <a href="#simulador" class="btn btn--primary btn--sm header-cta">
          <span>Pedir Orçamento</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </a>
        <button
          type="button"
          id="menu-toggle"
          class="menu-toggle"
          aria-expanded="false"
          aria-controls="nav-principal"
          aria-label="Abrir menu de navegação"
        >
          <i data-lucide="menu" class="icon-menu" aria-hidden="true"></i>
          <i data-lucide="x" class="icon-close" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </header>`;
}
