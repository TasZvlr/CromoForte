import { SUBSTRATE_MATERIALS } from '../../../shared/constants.js';
import { escapeHtml } from '../logo.js';

export function renderMaterialsSection(): string {
  const materialsMatrixHtml = SUBSTRATE_MATERIALS.filter((m) => m.value !== 'nao_sei')
    .map((mat) => {
      const statusClass =
        mat.compatibilityBadge.includes('Direta') || mat.compatibilityBadge.includes('Nobre')
          ? 'direct'
          : mat.compatibilityBadge.includes('Especial')
            ? 'special'
            : 'review';

      return `<article class="material-card material-card--${statusClass}" data-reveal="fade-up">
        <div class="material-card-head">
          <h3 class="material-title">${escapeHtml(mat.label)}</h3>
          <span class="material-badge material-badge--${statusClass}">${escapeHtml(mat.compatibilityBadge)}</span>
        </div>
        <p class="material-note">${escapeHtml(mat.technicalNote)}</p>
        <button
          type="button"
          class="material-cta"
          data-select-material="${escapeHtml(mat.value)}"
        >
          <span>Orçar peça neste material</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </button>
      </article>`;
    })
    .join('\n');

  return `<!-- 4. MATRIZ DE COMPATIBILIDADE DE MATERIAIS -->
    <section id="materiais" class="section section--darker">
      <div class="container">
        <div class="section-header" data-reveal="fade-up">
          <span class="section-eyebrow">TRIAGEM TÉCNICA DE SUBSTRATOS</span>
          <h2 class="section-title">Materiais Compatíveis com Cromagem e Galvanoplastia</h2>
          <p class="section-subtitle">
            Confira como cada substrato é preparado na bancada da Cromoforte antes dos banhos sequenciais e solicite avaliação direta da sua peça.
          </p>
        </div>

        <div class="materials-grid">
          ${materialsMatrixHtml}
        </div>
      </div>
    </section>`;
}
