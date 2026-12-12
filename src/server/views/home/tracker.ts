import { POST_CHROME_CARE_RULES } from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';

export function renderTrackerSection(): string {
  const careRulesHtml = POST_CHROME_CARE_RULES.map(
    (rule) => `<div class="care-rule-item">
      <strong>${escapeHtml(rule.title)}</strong>
      <p>${escapeHtml(rule.detail)}</p>
    </div>`
  ).join('\n');

  return `<!-- 9. ACOMPANHAMENTO DE PEDIDOS + MANUAL POS-CROMAGEM -->
    <section id="rastreio" class="section">
      <div class="container tracker-container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ACOMPANHAMENTO PROTEGIDO</span>
          <h2 class="section-title">Consulte o Status do seu Serviço</h2>
          <p class="section-subtitle">
            Digite seu código único <strong>CF-XXXX-XXXX</strong> e confirme os 4 últimos dígitos do seu telefone (ou e-mail) para visualizar a linha do tempo da peça.
          </p>
        </div>

        <div class="panel-card tracker-panel" data-reveal="scale">
          <form id="form-rastreio" class="tracker-form" action="/api/orders/track" method="POST" novalidate>
            <div class="form-group form-group--flush">
              <label for="track-code" class="form-label">Código do Protocolo</label>
              <input
                type="text"
                id="track-code"
                name="trackingCode"
                class="form-control"
                placeholder="CF-XXXX-XXXX"
                maxlength="12"
                autocomplete="off"
                required
              >
            </div>

            <div class="form-group form-group--flush">
              <label for="track-verifier" class="form-label">4 últimos dígitos do tel. ou e-mail</label>
              <input
                type="text"
                id="track-verifier"
                name="verifier"
                class="form-control"
                placeholder="Ex.: 2674 ou voce@email.com"
                autocomplete="off"
                required
              >
            </div>

            <button type="submit" id="btn-track-submit" class="btn btn--primary">
              <span class="btn-spinner" aria-hidden="true"></span>
              <i data-lucide="search" class="btn-icon-send" aria-hidden="true"></i>
              <span>Consultar</span>
            </button>
          </form>

          <div id="tracker-feedback" class="form-feedback tracker-feedback" role="alert" aria-live="polite"></div>

          <div id="tracker-result" class="tracker-result" hidden aria-live="polite"></div>

          <!-- Guia Permanente de Conservacao Pos-Cromagem e Garantia -->
          <details id="care-warranty-panel" class="care-warranty-details">
            <summary class="care-warranty-summary">
              <span class="care-warranty-summary-left">
                <i data-lucide="droplets" aria-hidden="true"></i>
                <span>Manual de Cuidados Pós-Cromagem, Proteção contra Maresia e Termos de Garantia</span>
              </span>
              <i data-lucide="chevron-down" aria-hidden="true"></i>
            </summary>
            <div class="care-rules-grid">
              ${careRulesHtml}
            </div>
          </details>
        </div>
      </div>
    </section>`;
}
