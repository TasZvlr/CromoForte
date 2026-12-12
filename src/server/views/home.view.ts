import { SITE_CONFIG } from '../../config/site.js';
import { renderViteAssetTags } from './assets.js';
import { renderAboutSection, renderTestimonialsSection } from './home/about.js';
import { renderContactSection } from './home/contact.js';
import { renderFaqSection } from './home/faq.js';
import { renderHomeFooter } from './home/footer.js';
import { renderHomeHead } from './home/head.js';
import { renderHomeHeader } from './home/header.js';
import { renderHeroSection } from './home/hero.js';
import { renderMaterialsSection } from './home/materials.js';
import { renderPortfolioSection } from './home/portfolio.js';
import { renderServicesSection } from './home/services.js';
import { renderShippingSection } from './home/shipping.js';
import { renderSimulatorSection } from './home/simulator.js';
import { renderTrackerSection } from './home/tracker.js';
import type { HomeRenderContext, HomeViewProps } from './home/types.js';

export type { HomeViewProps } from './home/types.js';

function createHomeContext(props: HomeViewProps): HomeRenderContext {
  const company = props.company;
  const canonicalBase = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
  const canonicalUrl = `${canonicalBase}/`;
  const ogImageUrl = `${canonicalBase}/images/og-cromoforte.jpg`;

  const whatsappHref = company.isWhatsappConfigured
    ? `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(company.defaultWhatsappMessage)}`
    : '#simulador';

  const shippingWhatsappMsg =
    'Olá! Estou em outra cidade e gostaria de fazer a pré-avaliação por foto para enviar uma peça à Cromoforte (Salvador - BA).';
  const shippingWhatsappHref = company.isWhatsappConfigured
    ? `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(shippingWhatsappMsg)}`
    : '#simulador';

  return {
    props,
    company,
    canonicalUrl,
    ogImageUrl,
    whatsappHref,
    shippingWhatsappHref,
  };
}

export function renderHomePage(props: HomeViewProps): string {
  const assets = renderViteAssetTags('src/client/main.ts');
  const ctx = createHomeContext(props);
  const bodyClassAttr = ctx.company.isWhatsappConfigured ? ' class="has-mobile-cta"' : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
${renderHomeHead(ctx, assets)}
<body${bodyClassAttr}>
  <a href="#conteudo-principal" class="skip-link">Pular para o conteúdo principal</a>

  ${renderHomeHeader(ctx)}

  <main id="conteudo-principal">
    ${renderHeroSection(ctx)}

    ${renderServicesSection(ctx)}

    ${renderMaterialsSection()}

    ${renderPortfolioSection(ctx)}

    ${renderShippingSection(ctx)}

    ${renderAboutSection(ctx)}

    ${renderTestimonialsSection(ctx)}

    ${renderSimulatorSection(ctx)}

    ${renderTrackerSection()}

    ${renderFaqSection()}

    ${renderContactSection(ctx)}
  </main>

  ${renderHomeFooter(ctx)}

  ${assets.scriptsHtml}
</body>
</html>`;
}
