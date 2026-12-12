import { AVERAGE_LEAD_TIME_LABEL, DIFERENCIAIS_CROMOFORTE } from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';
import type { HomeRenderContext } from './types.js';

export function renderAboutSection(ctx: HomeRenderContext): string {
  const { company } = ctx;

  const diferenciaisHtml = DIFERENCIAIS_CROMOFORTE.map(
    (item) => `<li class="differential-item">
        <i data-lucide="check-circle-2" aria-hidden="true"></i>
        <span>${escapeHtml(item)}</span>
      </li>`
  ).join('\n');

  const aboutText =
    company.aboutHistory.length > 0
      ? escapeHtml(company.aboutHistory)
      : 'Sediada em Salvador - BA, a Cromoforte atua com engenharia de superfícies e galvanoplastia em Salvador e Bahia, atendendo tanto a restauração estética automotiva quanto o revestimento técnico industrial. Combinamos descromo seguro, polimento mecânico espelhado, banhos sequenciais de cobre, níquel e cromo e inspeção individual para entregar brilho duradouro.';

  const experiencePillarHtml =
    company.yearsExperienceLabel.length > 0
      ? `<div class="stat-card">
          <span class="stat-value">${escapeHtml(company.yearsExperienceLabel)}</span>
          <span class="stat-label">Trajetória e Experiência</span>
        </div>`
      : `<div class="stat-card">
          <span class="stat-value">B2C &amp; B2B</span>
          <span class="stat-label">Restauração Automotiva e Cromo Duro Industrial</span>
        </div>`;

  return `<!-- 7. SOBRE A CROMOFORTE -->
    <section id="sobre" class="section">
      <div class="container about-grid">
        <div class="about-content" data-reveal="fade-up">
          <span class="section-eyebrow">ENGENHARIA DE SUPERFÍCIES</span>
          <h2 class="section-title">Padrão Técnico em Galvanoplastia na Bahia</h2>
          <p class="about-text">
            ${aboutText}
          </p>

          <ul class="differentials-list">
            ${diferenciaisHtml}
          </ul>

          <a href="#simulador" class="btn btn--primary">
            <span>Solicitar Avaliação Técnica</span>
            <i data-lucide="message-square" aria-hidden="true"></i>
          </a>
        </div>

        <div class="stats-grid" aria-label="Destaques operacionais da Cromoforte" data-reveal="scale">
          ${experiencePillarHtml}
          <div class="stat-card">
            <span class="stat-value">Salvador</span>
            <span class="stat-label">Base física na Bahia + envio para todo o Brasil</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">14–30 dias</span>
            <span class="stat-label">Prazo médio real (${escapeHtml(AVERAGE_LEAD_TIME_LABEL)})</span>
          </div>
          <div class="stat-card">
            <span class="stat-value">6 Etapas</span>
            <span class="stat-label">Linha do tempo rastreável pelo cliente</span>
          </div>
        </div>
      </div>
    </section>`;
}

export function renderTestimonialsSection(ctx: HomeRenderContext): string {
  const { company, props } = ctx;
  const hasRealTestimonials = props.testimonials.length > 0;
  const hasGoogleUrl = company.googleReviewsUrl.length > 0;

  if (!hasRealTestimonials && !hasGoogleUrl) {
    return '';
  }

  return `<section id="avaliacoes" class="section">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">PROVA SOCIAL VERIFICADA</span>
          <h2 class="section-title">Avaliações de Clientes</h2>
          <p class="section-subtitle">
            Relatos reais de proprietários, restauradores e empresas atendidos pela Cromoforte.
          </p>
        </div>

        ${
          hasGoogleUrl
            ? `<div class="google-review-banner" data-reveal="fade-up">
            <div class="google-review-info">
              <span class="google-review-stars" aria-hidden="true">★★★★★</span>
              <div>
                <strong>Perfil Oficial no Google</strong>
                <span>${
                  company.googleRatingLabel
                    ? escapeHtml(company.googleRatingLabel)
                    : 'Confira avaliações públicas verificadas no Google Maps'
                }</span>
              </div>
            </div>
            <a
              href="${escapeHtml(company.googleReviewsUrl)}"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn--secondary btn--sm"
            >
              <span>Ver no Google</span>
              <i data-lucide="external-link" aria-hidden="true"></i>
            </a>
          </div>`
            : ''
        }

        ${
          hasRealTestimonials
            ? `<div class="testimonials-grid">
            ${props.testimonials
              .map((t) => {
                const stars = '★'.repeat(Math.max(1, Math.min(5, t.rating)));
                const subtitleParts = [t.partOrVehicle, t.serviceTitle, t.customerRoleOrCity]
                  .map((s) => s.trim())
                  .filter(Boolean);
                return `<article class="testimonial-card" data-reveal="fade-up">
                  <div class="testimonial-stars" aria-label="Nota ${t.rating} de 5">${stars}</div>
                  <blockquote class="testimonial-quote">“${escapeHtml(t.quoteText)}”</blockquote>
                  <div class="testimonial-author">
                    <strong>${escapeHtml(t.customerName)}</strong>
                    <span>${escapeHtml(subtitleParts.join(' • '))}</span>
                  </div>
                </article>`;
              })
              .join('\n')}
          </div>`
            : ''
        }
      </div>
    </section>`;
}
