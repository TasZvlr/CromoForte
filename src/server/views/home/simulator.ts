import {
  AVERAGE_LEAD_TIME_LABEL,
  CUSTOMER_SEGMENTS,
  LEAD_TIME_PROCESS_SUMMARY,
  PART_CONDITIONS,
  SUBSTRATE_MATERIALS,
  VEHICLE_TYPES,
} from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderSimulatorSection(ctx: HomeRenderContext): string {
  const { company, props } = ctx;

  const segmentRadiosHtml = CUSTOMER_SEGMENTS.map(
    (seg, idx) => `<label class="segment-pill${idx === 0 ? ' is-selected' : ''}">
      <input
        type="radio"
        name="customerSegment"
        value="${escapeHtml(seg.value)}"
        ${idx === 0 ? 'checked' : ''}
      >
      <span>${escapeHtml(seg.label)}</span>
    </label>`
  ).join('\n');

  const vehicleOptionsHtml = VEHICLE_TYPES.map(
    (v) => `<option value="${escapeHtml(v.value)}">${escapeHtml(v.label)}</option>`
  ).join('\n');

  const materialOptionsHtml = SUBSTRATE_MATERIALS.map(
    (m) =>
      `<option value="${escapeHtml(m.value)}" data-note="${escapeHtml(m.technicalNote)}" data-badge="${escapeHtml(m.compatibilityBadge)}">${escapeHtml(m.label)}</option>`
  ).join('\n');

  const conditionOptionsHtml = PART_CONDITIONS.map(
    (c) => `<option value="${escapeHtml(c.value)}">${escapeHtml(c.label)}</option>`
  ).join('\n');

  const conditionVisualCardsHtml = PART_CONDITIONS.map(
    (c, idx) => `<button
      type="button"
      class="condition-guide-card"
      data-pick-condition="${escapeHtml(c.value)}"
      aria-pressed="false"
    >
      <span class="condition-guide-step">Nível ${idx + 1}</span>
      <strong class="condition-guide-title">${escapeHtml(c.visualTitle)}</strong>
      <span class="condition-guide-desc">${escapeHtml(c.visualGuide)}</span>
    </button>`
  ).join('\n');

  const serviceOptionsHtml = props.services
    .map((s) => {
      const t = escapeHtml(s.title);
      return `<option value="${t}">${t}</option>`;
    })
    .join('\n');

  return `<!-- 8. SIMULADOR DE ORCAMENTO GUIADO -->
    <section id="simulador" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">ORÇAMENTO SOB ANÁLISE DA PEÇA</span>
          <h2 class="section-title">Simulador de Orçamento de Cromagem</h2>
          <p class="section-subtitle">
            Descreva sua peça, anexe fotos para nossa equipe em Salvador - BA e gere seu protocolo rastreável com resumo pronto para o WhatsApp ${escapeHtml(company.phoneDisplay)}.
          </p>
        </div>

        <div class="simulator-layout">
          <div class="panel-card" data-reveal="fade-up">
            <div class="notice-banner">
              <i data-lucide="shield-check" aria-hidden="true"></i>
              <p>
                <strong>Transparência Técnica e Prazo Real:</strong> Orçamento sob análise real de material, área superficial e preparação. Prazo médio de execução: <strong>${escapeHtml(AVERAGE_LEAD_TIME_LABEL)}</strong> (${escapeHtml(LEAD_TIME_PROCESS_SUMMARY.toLowerCase())}).
              </p>
            </div>

            <form
              id="form-simulador"
              action="/api/quotes"
              method="POST"
              enctype="multipart/form-data"
              novalidate
            >
              <input type="hidden" name="csrf_token" value="${escapeHtml(props.csrfToken)}">

              <div class="hp-field" aria-hidden="true">
                <label for="website_hp">Não preencha este campo</label>
                <input type="text" id="website_hp" name="websiteHp" tabindex="-1" autocomplete="off">
              </div>

              <!-- Seletor B2C vs B2B -->
              <div class="form-group">
                <span class="form-label">Perfil do Atendimento</span>
                <div class="segment-selector" role="radiogroup" aria-label="Perfil do atendimento">
                  ${segmentRadiosHtml}
                </div>
              </div>

              <div id="b2b-extra-row" class="form-group" hidden>
                <label for="companyDocument" class="form-label">Razão Social ou CNPJ (Opcional — Atendimento Industrial)</label>
                <input
                  type="text"
                  id="companyDocument"
                  name="companyDocument"
                  class="form-control"
                  placeholder="Ex.: Metalúrgica Exemplo Ltda — CNPJ 00.000.000/0001-00"
                >
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="vehicleType" class="form-label">Aplicação / Tipo de Veículo</label>
                  <select id="vehicleType" name="vehicleType" class="form-control" required>
                    <option value="" disabled selected>Selecione a aplicação</option>
                    ${vehicleOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="partName" class="form-label">Qual peça deseja cromar?</label>
                  <input
                    type="text"
                    id="partName"
                    name="partName"
                    class="form-control"
                    placeholder="Ex.: Para-choque Opala, Haste hidráulica Ø50mm..."
                    required
                  >
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="substrateMaterial" class="form-label">Material da Peça</label>
                  <select id="substrateMaterial" name="substrateMaterial" class="form-control" required>
                    ${materialOptionsHtml}
                  </select>
                </div>

                <div class="form-group">
                  <label for="servico" class="form-label">Serviço Desejado</label>
                  <select id="servico" name="serviceTitle" class="form-control" required>
                    <option value="" disabled selected>Selecione o serviço</option>
                    ${serviceOptionsHtml}
                    <option value="Outro">Outro / Recomendação Técnica</option>
                  </select>
                </div>
              </div>

              <div id="material-live-tip" class="inline-tech-tip" aria-live="polite">
                <i data-lucide="info" aria-hidden="true"></i>
                <span id="material-live-tip-text">${escapeHtml(SUBSTRATE_MATERIALS[0].technicalNote)}</span>
              </div>

              <!-- Guia Visual de Estado da Peca -->
              <div class="form-group">
                <label for="partCondition" class="form-label">Estado Atual da Peça (clique no cartão correspondente ou selecione abaixo)</label>
                <div class="condition-guide-grid" role="group" aria-label="Guia visual para classificar o estado da peça">
                  ${conditionVisualCardsHtml}
                </div>
                <select id="partCondition" name="partCondition" class="form-control" required>
                  <option value="" disabled selected>Confirme o estado de conservação</option>
                  ${conditionOptionsHtml}
                </select>
              </div>

              <div class="form-group">
                <label for="quote-photos" class="form-label">
                  Fotos da Peça (Recomendado — até 3 fotos JPEG, PNG ou WebP)
                </label>
                <label for="quote-photos" class="upload-dropzone">
                  <i data-lucide="upload" aria-hidden="true"></i>
                  <span>Toque ou clique para anexar fotos da peça</span>
                  <small class="text-muted">Otimização automática para envio rápido no 4G + armazenamento seguro no painel</small>
                </label>
                <input
                  type="file"
                  id="quote-photos"
                  name="photos"
                  class="sr-only"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                >
                <div id="upload-preview-list" class="upload-preview-list" aria-live="polite"></div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="customerName" class="form-label">Seu Nome ou Responsável</label>
                  <input
                    type="text"
                    id="customerName"
                    name="customerName"
                    class="form-control"
                    placeholder="Digite seu nome"
                    autocomplete="name"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="cityState" class="form-label">Cidade / UF</label>
                  <input
                    type="text"
                    id="cityState"
                    name="cityState"
                    class="form-control"
                    placeholder="Ex.: Salvador - BA, Feira de Santana - BA..."
                    value="Salvador - BA"
                    required
                  >
                </div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="customerPhone" class="form-label">Telefone / WhatsApp com DDD</label>
                  <input
                    type="tel"
                    id="customerPhone"
                    name="customerPhone"
                    class="form-control"
                    placeholder="(71) 99999-9999"
                    autocomplete="tel"
                    maxlength="15"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="customerEmail" class="form-label">E-mail (Opcional — usado também para consulta do pedido)</label>
                  <input
                    type="email"
                    id="customerEmail"
                    name="customerEmail"
                    class="form-control"
                    placeholder="voce@email.com (opcional)"
                    autocomplete="email"
                  >
                </div>
              </div>

              <div class="form-group">
                <label for="notes" class="form-label">Medidas Aproximadas e Observações</label>
                <textarea
                  id="notes"
                  name="notes"
                  class="form-control"
                  rows="3"
                  placeholder="Informe comprimento/diâmetro aproximado, quantidade de peças, se já possui cromo antigo ou necessidade de tolerância dimensional"
                  required
                ></textarea>
              </div>

              <div id="simulator-feedback" class="form-feedback" role="alert" aria-live="polite"></div>

              <button type="submit" id="btn-submit-quote" class="btn btn--primary btn--full">
                <span class="btn-spinner" aria-hidden="true"></span>
                <i data-lucide="send" class="btn-icon-send" aria-hidden="true"></i>
                <span id="btn-submit-quote-label">Registrar Pedido e Abrir Resumo no WhatsApp</span>
              </button>
            </form>
          </div>

          <aside class="simulator-aside" data-reveal="fade-up" aria-label="Orientações para um orçamento rápido">
            <div class="panel-card">
              <h3 class="service-title">Como agilizar sua avaliação</h3>
              <p class="about-text simulator-aside-lead">
                Seu pedido fica salvo com fotos no sistema da Cromoforte e já prepara a mensagem técnica completa para o WhatsApp <strong>${escapeHtml(company.phoneDisplay)}</strong>.
              </p>
              <ul class="contact-info-list">
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="image"></i></span>
                  <div>
                    <span class="contact-info-label">1. Fotos nítidas</span>
                    <span class="contact-info-value">Fotografe a peça inteira e aproxime onde houver ferrugem, furos ou desgaste.</span>
                  </div>
                </li>
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="sliders-horizontal"></i></span>
                  <div>
                    <span class="contact-info-label">2. Medidas aproximadas</span>
                    <span class="contact-info-value">Comprimento e largura (ou diâmetro/curso em cilindros industriais) aceleram o cálculo de cuba.</span>
                  </div>
                </li>
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="clock"></i></span>
                  <div>
                    <span class="contact-info-label">3. Prazo médio: ${escapeHtml(AVERAGE_LEAD_TIME_LABEL)}</span>
                    <span class="contact-info-value">Peças menores/decorativas: 14 a 20 dias úteis. Restaurações ou lotes industriais: 20 a 30 dias úteis.</span>
                  </div>
                </li>
                <li class="contact-info-item">
                  <span class="contact-icon-box" aria-hidden="true"><i data-lucide="package-check"></i></span>
                  <div>
                    <span class="contact-info-label">4. Protocolo CF-XXXX-XXXX</span>
                    <span class="contact-info-value">Acompanhe da chegada em bancada até a liberação para retirada ou despacho.</span>
                  </div>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>`;
}
