import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderHomePage, type HomeViewProps } from '../../src/server/views/home.view.js';
import {
  AVERAGE_LEAD_TIME_LABEL,
  DEFAULT_SERVICES_SEED,
  getServiceLeadTime,
} from '../../src/shared/constants.js';

function createBaseProps(overrides: Partial<HomeViewProps> = {}): HomeViewProps {
  return {
    csrfToken: 'test-csrf-token-123',
    company: {
      whatsappE164: '5571991022674',
      isWhatsappConfigured: true,
      phoneDisplay: '(71) 9 9102-2674',
      isPhoneConfigured: true,
      cityRegion: 'Salvador - BA',
      acceptsNationalShipping: true,
      email: 'contato@cromoforte.com.br',
      isEmailConfigured: true,
      address: '',
      isAddressConfigured: false,
      businessHours: '',
      isBusinessHoursConfigured: false,
      aboutHistory: '',
      yearsExperienceLabel: '',
      googleReviewsUrl: '',
      googleRatingLabel: '',
      logoUrl: '/images/logo-cromoforte.webp',
      defaultWhatsappMessage: 'Olá! Gostaria de um orçamento.',
    },
    services: DEFAULT_SERVICES_SEED.map((srv, idx) => ({
      id: idx + 1,
      slug: srv.slug,
      title: srv.title,
      description: srv.description,
      iconName: srv.iconName,
      isFeatured: srv.isFeatured,
      sortOrder: srv.sortOrder,
    })),
    categories: [{ id: 1, slug: 'carros', name: 'Carros & Clássicos', sortOrder: 1 }],
    galleryItems: [
      {
        id: 1,
        categoryId: 1,
        categorySlug: 'carros',
        categoryName: 'Carros & Clássicos',
        serviceId: 1,
        serviceTitle: 'Cromagem Decorativa',
        title: 'Para-choque Clássico',
        description: 'Acabamento espelhado.',
        imagePath: '/images/demo.webp',
        altText: 'Para-choque Clássico — Cromoforte',
        sortOrder: 1,
      },
    ],
    beforeAfterItems: [
      {
        id: 1,
        title: 'Para-choque Clássico',
        categoryLabel: 'Restauração Automotiva',
        description: 'Comparativo antes e depois.',
        beforeImagePath: null,
        afterImagePath: null,
        sortOrder: 1,
      },
    ],
    testimonials: [],
    ...overrides,
  };
}

describe('Modular home.view.ts unit tests', () => {
  it('maps real service lead times within 14 to 30 business days with safe fallback', () => {
    assert.equal(AVERAGE_LEAD_TIME_LABEL, '14 a 30 dias úteis');
    assert.equal(getServiceLeadTime('cromagem-decorativa'), '14 a 20 dias úteis');
    assert.equal(getServiceLeadTime('cromagem-dura'), '20 a 30 dias úteis');
    assert.equal(getServiceLeadTime('recuperacao-de-pecas'), '20 a 30 dias úteis');
    assert.equal(getServiceLeadTime('servico-customizado-admin'), '14 a 30 dias úteis');
  });

  it('renders chrome typography, shortened Envio nav, 14-30 day turnaround, local SEO and clean CSP', () => {
    const html = renderHomePage(createBaseProps());

    // Navbar encurtado para "Envio" mantendo #envio-nacional
    assert.match(html, /<a href="#envio-nacional" class="nav-link">Envio<\/a>/);
    assert.doesNotMatch(html, />Outras Cidades<\/a>/);

    // Tipografia enxuta: Archivo (600;700;800) + Inter (400;500;600)
    assert.match(
      html,
      /fonts\.googleapis\.com\/css2\?family=Archivo:wght@600;700;800&family=Inter:wght@400;500;600&display=swap/
    );
    assert.match(html, /class="brand-wordmark brand-name"/);

    // Prazo real 14 a 30 dias uteis + detalhes de processo
    assert.match(html, /14 a 30 dias úteis/);
    assert.match(html, /Prazo médio: 14 a 20 dias úteis/);
    assert.match(html, /Prazo médio: 20 a 30 dias úteis/);
    assert.match(html, /Orçamento sob análise da peça/);
    assert.match(html, /descromo/i);
    assert.match(html, /cobre, níquel e cromo/i);

    // SEO local Salvador / Bahia + envio nacional + JSON-LD sem avaliacoes falsas
    assert.match(html, /Cromagem em Salvador/i);
    assert.match(html, /galvanoplastia em Salvador e Bahia/i);
    assert.match(html, /todo o Brasil/i);
    assert.match(html, /"@type":"LocalBusiness"/);
    assert.match(html, /"hasOfferCatalog"/);
    assert.doesNotMatch(html, /"aggregateRating"/);
    assert.doesNotMatch(html, /id="avaliacoes"/);

    // E-mail preservado (opcional no simulador e card no contato)
    assert.match(html, /id="customerEmail"/);
    assert.doesNotMatch(html, /id="customerEmail"[^>]*required/);
    assert.match(html, /mailto:contato@cromoforte\.com\.br/);

    // Barra fixa WhatsApp mobile ativa quando WhatsApp configurado
    assert.match(html, /<body class="has-mobile-cta">/);
    assert.match(html, /class="mobile-cta-bar"/);
    assert.match(html, /Orçamento no WhatsApp/);
    assert.match(html, /class="mobile-cta-simular"[^>]*>[\s\S]*Simular/);

    // CSP limpa (zero style="..." inline) e checklist Lighthouse (unico h1, width/height em todas imgs)
    assert.doesNotMatch(html, /\sstyle="/);
    const h1Matches = html.match(/<h1\b/g) ?? [];
    assert.equal(h1Matches.length, 1);

    const imgTags = html.match(/<img\b[^>]*>/g) ?? [];
    assert.ok(imgTags.length >= 5);
    for (const imgTag of imgTags) {
      assert.match(imgTag, /\bwidth="\d+"/);
      assert.match(imgTag, /\bheight="\d+"/);
    }
  });

  it('omits mobile WhatsApp bar and keeps email contact card when WhatsApp/email are unconfigured', () => {
    const base = createBaseProps();
    const html = renderHomePage({
      ...base,
      company: {
        ...base.company,
        whatsappE164: '',
        isWhatsappConfigured: false,
        email: '',
        isEmailConfigured: false,
      },
    });

    assert.doesNotMatch(html, /class="has-mobile-cta"/);
    assert.doesNotMatch(html, /class="mobile-cta-bar"/);
    assert.doesNotMatch(html, /class="whatsapp-float"/);
    assert.match(html, /E-mail &amp; Triagem Técnica Online/);
  });
});
