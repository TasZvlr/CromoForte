import {
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_HOURS,
  CONTACT_PHONE_DISPLAY,
  CONTACT_WHATSAPP_MSG,
  CONTACT_WHATSAPP_NUMBER,
  GALERIA_CROMOFORTE,
  SERVICOS_CROMOFORTE,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_SLOGAN,
  SITE_TITLE,
  SITE_URL,
} from './config.js';
import { renderLogo } from './logo.js';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

const GALLERY_FALLBACK_SVG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230b1121'/%3E%3Cstop offset='100%25' stop-color='%231e293b'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='600' fill='url(%23g)'/%3E%3Ccircle cx='400' cy='265' r='64' fill='none' stroke='%230ea5e9' stroke-width='10' stroke-dasharray='260 65' stroke-linecap='round'/%3E%3Ctext x='400' y='385' text-anchor='middle' fill='%2394a3b8' font-family='sans-serif' font-size='26' font-weight='700' letter-spacing='4'%3ECROMOFORTE%3C/text%3E%3C/svg%3E";

const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230b1121'/%3E%3Ccircle cx='32' cy='32' r='22' fill='none' stroke='%23cbd5e1' stroke-width='4'/%3E%3Cpath d='M42 22.5A14 14 0 1 0 42 41.5' fill='none' stroke='%230ea5e9' stroke-width='7' stroke-linecap='round'/%3E%3C/svg%3E";

const DIFERENCIAIS: readonly string[] = [
  'Tecnologia de ponta',
  'Equipe qualificada',
  'Processos certificados',
  'Atendimento personalizado',
  'Compromisso com prazos',
  'Soluções sustentáveis',
];

export function renderIndexPage(csrfToken: string): string {
  const whatsappHref = `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(CONTACT_WHATSAPP_MSG)}`;
  const telHref = `tel:+${CONTACT_WHATSAPP_NUMBER}`;

  const servicesHtml = SERVICOS_CROMOFORTE.map((servico) => {
    const featuredClass = servico.destaque ? ' service-card--featured' : '';
    const badgeHtml = servico.destaque
      ? '<span class="service-badge">Destaque Industrial</span>'
      : '';
    const titulo = escapeHtml(servico.titulo);
    const descricao = escapeHtml(servico.descricao);
    const icone = escapeHtml(servico.icone);

    return `<article class="service-card${featuredClass}">
        ${badgeHtml}
        <div class="service-icon" aria-hidden="true">
          <i data-lucide="${icone}"></i>
        </div>
        <h3 class="service-title">${titulo}</h3>
        <p class="service-description">${descricao}</p>
        <button type="button" class="service-cta" data-select-service="${titulo}">
          <span>Solicitar este serviço</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </button>
      </article>`;
  }).join('\n');

  const diferenciaisHtml = DIFERENCIAIS.map(
    (item) => `<li class="differential-item">
        <i data-lucide="check-circle-2" aria-hidden="true"></i>
        <span>${escapeHtml(item)}</span>
      </li>`
  ).join('\n');

  const escapedFallback = escapeHtml(GALLERY_FALLBACK_SVG);

  const galleryHtml = GALERIA_CROMOFORTE.map((projeto) => {
    const titulo = escapeHtml(projeto.titulo);
    const categoria = escapeHtml(projeto.categoria);
    const descricao = escapeHtml(projeto.descricao);
    const imagem = escapeHtml(projeto.imagem);

    return `<button
        type="button"
        class="gallery-card"
        data-title="${titulo}"
        data-category="${categoria}"
        data-description="${descricao}"
        data-image="${imagem}"
        data-fallback="${escapedFallback}"
        aria-label="Ampliar imagem: ${titulo}"
      >
        <img
          src="${imagem}"
          alt="${titulo} — CROMOFORTE"
          loading="lazy"
          decoding="async"
          onerror="this.onerror=null;this.src='${escapedFallback}';"
        >
        <span class="gallery-overlay">
          <span class="gallery-zoom" aria-hidden="true">
            <i data-lucide="zoom-in"></i>
          </span>
          <span class="gallery-category">${categoria}</span>
          <span class="gallery-title">${titulo}</span>
        </span>
      </button>`;
  }).join('\n');

  const serviceOptionsHtml = SERVICOS_CROMOFORTE.map((servico) => {
    const titulo = escapeHtml(servico.titulo);
    return `<option value="${titulo}">${titulo}</option>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(SITE_TITLE)}</title>
  <meta name="description" content="${escapeHtml(SITE_DESCRIPTION)}">
  <meta name="theme-color" content="#0f172a">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">
  <meta property="og:title" content="${escapeHtml(SITE_TITLE)}">
  <meta property="og:description" content="${escapeHtml(SITE_DESCRIPTION)}">
  <meta property="og:url" content="${escapeHtml(SITE_URL)}">

  <!-- Favicon SVG Inline -->
  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">

  <!-- Google Fonts: Poppins -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

  <!-- Stylesheet -->
  <link rel="stylesheet" href="./assets/css/CROMOFORTE.css">
</head>
<body>

  <!-- 1. HEADER FIXO -->
  <header id="cabecalho">
    <div class="container header-inner">
      <a href="#inicio" class="brand-link" aria-label="CROMOFORTE - Início">
        ${renderLogo('header')}
      </a>

      <nav id="nav-principal" aria-label="Navegação principal">
        <ul class="nav-list">
          <li><a href="#inicio" class="nav-link active">Início</a></li>
          <li><a href="#servicos" class="nav-link">Serviços</a></li>
          <li><a href="#sobre" class="nav-link">Sobre</a></li>
          <li><a href="#galeria" class="nav-link">Galeria</a></li>
          <li><a href="#contato" class="nav-link">Contato</a></li>
        </ul>
      </nav>

      <div class="header-actions">
        <a href="#contato" class="btn btn--primary btn--sm header-cta">
          <span>Orçamento</span>
          <i data-lucide="arrow-right" aria-hidden="true"></i>
        </a>
        <button
          type="button"
          id="menu-toggle"
          class="menu-toggle"
          aria-expanded="false"
          aria-controls="nav-principal"
          aria-label="Abrir menu"
        >
          <i data-lucide="menu" class="icon-menu" aria-hidden="true"></i>
          <i data-lucide="x" class="icon-close" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </header>

  <main>
    <!-- 2. HERO SECTION -->
    <section id="inicio">
      <div class="container hero-content">
        <div class="hero-emblem">
          ${renderLogo('hero')}
        </div>

        <div class="hero-badge">• Alta Resistência • Durabilidade • Brilho</div>

        <h1 class="hero-title">CROMOFORTE</h1>

        <p class="hero-slogan">${escapeHtml(SITE_SLOGAN)}</p>

        <p class="hero-description">
          Soluções avançadas em cromagem automotiva, cromagem industrial e revestimentos metálicos de alta performance. Unimos controle químico rigoroso, precisão dimensional e acabamento impecável para elevar a resistência e a vida útil das suas peças.
        </p>

        <div class="hero-actions">
          <a href="#contato" class="btn btn--primary">
            <span>Solicitar Orçamento</span>
            <i data-lucide="arrow-right" aria-hidden="true"></i>
          </a>
          <a href="#servicos" class="btn btn--secondary">
            <span>Nossos Serviços</span>
            <i data-lucide="layers" aria-hidden="true"></i>
          </a>
        </div>
      </div>
    </section>

    <!-- 3. NOSSOS SERVICOS -->
    <section id="servicos" class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">O QUE FAZEMOS</span>
          <h2 class="section-title">Nossos Serviços</h2>
          <p class="section-subtitle">
            Processos eletrolíticos de precisão desenvolvidos para atender às exigências técnicas dos setores industrial, hidráulico e automotivo.
          </p>
        </div>

        <div class="services-grid">
          ${servicesHtml}
        </div>
      </div>
    </section>

    <!-- 4. QUEM SOMOS -->
    <section id="sobre" class="section section--darker">
      <div class="container about-grid">
        <div class="about-content">
          <span class="section-eyebrow">QUEM SOMOS</span>
          <h2 class="section-title">Excelência em Cromagem Automotiva e Industrial</h2>
          <p class="about-text">
            A CROMOFORTE atua com rigor técnico em revestimentos superficiais, combinando controle químico contínuo de banhos, preparação metalúrgica criteriosa e inspeção dimensional em cada etapa. Entregamos aderência superior, uniformidade de camada e acabamento de alto padrão para peças unitárias ou lotes industriais.
          </p>

          <ul class="differentials-list">
            ${diferenciaisHtml}
          </ul>

          <a href="#contato" class="btn btn--primary">
            <span>Fale Conosco</span>
            <i data-lucide="message-square" aria-hidden="true"></i>
          </a>
        </div>

        <div class="stats-grid" aria-label="Indicadores da CROMOFORTE">
          <div class="stat-card">
            <span class="stat-value" data-counter="15" data-suffix="+">15+</span>
            <span class="stat-label">Anos de Experiência</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="5000" data-suffix="+">5000+</span>
            <span class="stat-label">Projetos Realizados</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="98" data-suffix="%">98%</span>
            <span class="stat-label">Clientes Satisfeitos</span>
          </div>
          <div class="stat-card">
            <span class="stat-value" data-counter="24" data-suffix="h">24h</span>
            <span class="stat-label">Suporte Técnico</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 5. GALERIA DE PROJETOS -->
    <section id="galeria" class="section">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">NOSSO TRABALHO</span>
          <h2 class="section-title">Galeria de Projetos</h2>
          <p class="section-subtitle">
            Confira exemplos de acabamentos, recuperações dimensionais e componentes industriais tratados com padrão técnico CROMOFORTE.
          </p>
        </div>

        <div class="gallery-grid">
          ${galleryHtml}
        </div>
      </div>

      <!-- Modal Lightbox -->
      <div
        id="lightbox-modal"
        class="lightbox-modal"
        role="dialog"
        aria-modal="true"
        aria-hidden="true"
        aria-labelledby="lightbox-title"
      >
        <div class="lightbox-dialog">
          <div class="lightbox-media">
            <button type="button" id="lightbox-close" class="lightbox-close" aria-label="Fechar visualização">
              <i data-lucide="x" aria-hidden="true"></i>
            </button>
            <button type="button" id="lightbox-prev" class="lightbox-nav lightbox-nav--prev" aria-label="Projeto anterior">
              <i data-lucide="chevron-left" aria-hidden="true"></i>
            </button>
            <img id="lightbox-img" src="${GALLERY_FALLBACK_SVG}" alt="Projeto CROMOFORTE">
            <button type="button" id="lightbox-next" class="lightbox-nav lightbox-nav--next" aria-label="Próximo projeto">
              <i data-lucide="chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div class="lightbox-caption">
            <div>
              <span id="lightbox-category" class="lightbox-meta-category"></span>
              <h3 id="lightbox-title" class="lightbox-meta-title"></h3>
              <p id="lightbox-desc" class="lightbox-meta-desc"></p>
            </div>
            <span id="lightbox-counter" class="lightbox-counter">1 / ${GALERIA_CROMOFORTE.length}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 6. CONTATO E ORCAMENTO -->
    <section id="contato" class="section section--darker">
      <div class="container">
        <div class="section-header">
          <span class="section-eyebrow">FALE CONOSCO</span>
          <h2 class="section-title">Entre em Contato</h2>
          <p class="section-subtitle">
            Solicite um orçamento técnico personalizado. Nossa equipe analisa suas especificações e retorna com agilidade.
          </p>
        </div>

        <div class="contact-grid">
          <div class="contact-card">
            <h3 class="contact-card-title">Informações de Contato</h3>
            <p class="contact-card-subtitle">
              Canais diretos para orçamentos industriais, dúvidas técnicas e agendamento de entrega de peças.
            </p>

            <ul class="contact-info-list">
              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="map-pin"></i>
                </span>
                <div>
                  <span class="contact-info-label">Endereço</span>
                  <span class="contact-info-value">${escapeHtml(CONTACT_ADDRESS)}</span>
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="phone"></i>
                </span>
                <div>
                  <span class="contact-info-label">Telefone / WhatsApp</span>
                  <a href="${escapeHtml(telHref)}" class="contact-info-value">
                    ${escapeHtml(CONTACT_PHONE_DISPLAY)}
                  </a>
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="mail"></i>
                </span>
                <div>
                  <span class="contact-info-label">E-mail Corporativo</span>
                  <a href="mailto:${escapeHtml(CONTACT_EMAIL)}" class="contact-info-value">
                    ${escapeHtml(CONTACT_EMAIL)}
                  </a>
                </div>
              </li>

              <li class="contact-info-item">
                <span class="contact-icon-box" aria-hidden="true">
                  <i data-lucide="clock"></i>
                </span>
                <div>
                  <span class="contact-info-label">Horário de Atendimento</span>
                  <span class="contact-info-value">${escapeHtml(CONTACT_HOURS)}</span>
                </div>
              </li>
            </ul>

            <div class="contact-whatsapp-box">
              <a
                href="${escapeHtml(whatsappHref)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn btn--secondary btn--full"
              >
                <i data-lucide="message-circle" aria-hidden="true"></i>
                <span>Atendimento Rápido via WhatsApp</span>
              </a>
            </div>
          </div>

          <div class="contact-card">
            <h3 class="contact-card-title">Envie sua Mensagem</h3>
            <p class="contact-card-subtitle">
              Preencha os dados abaixo e informe detalhes da peça ou do serviço desejado.
            </p>

            <form id="form-orcamento" action="./api/enviar-orcamento" method="POST" novalidate>
              <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}">

              <div class="hp-field" aria-hidden="true">
                <label for="website_hp">Não preencha este campo</label>
                <input type="text" id="website_hp" name="website_hp" tabindex="-1" autocomplete="off">
              </div>

              <div class="form-group">
                <label for="nome" class="form-label">Nome Completo</label>
                <input
                  type="text"
                  id="nome"
                  name="nome"
                  class="form-control"
                  placeholder="Digite seu nome completo"
                  autocomplete="name"
                  required
                >
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="email" class="form-label">E-mail</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    class="form-control"
                    placeholder="voce@empresa.com.br"
                    autocomplete="email"
                    required
                  >
                </div>

                <div class="form-group">
                  <label for="telefone" class="form-label">Telefone</label>
                  <input
                    type="tel"
                    id="telefone"
                    name="telefone"
                    class="form-control"
                    placeholder="(11) 99999-9999"
                    autocomplete="tel"
                    maxlength="15"
                    required
                  >
                </div>
              </div>

              <div class="form-group">
                <label for="servico" class="form-label">Tipo de Serviço</label>
                <select id="servico" name="servico" class="form-control" required>
                  <option value="" disabled selected>Selecione o tipo de serviço</option>
                  ${serviceOptionsHtml}
                  <option value="Outro">Outro</option>
                </select>
              </div>

              <div class="form-group">
                <label for="mensagem" class="form-label">Mensagem</label>
                <textarea
                  id="mensagem"
                  name="mensagem"
                  class="form-control"
                  rows="4"
                  placeholder="Informe tipo de peça, dimensões aproximadas, quantidade e prazo desejado"
                  required
                ></textarea>
              </div>

              <div id="form-feedback" class="form-feedback" role="alert" aria-live="polite"></div>

              <button type="submit" id="btn-enviar-orcamento" class="btn btn--primary btn--full">
                <span class="btn-spinner" aria-hidden="true"></span>
                <i data-lucide="send" class="btn-icon-send" aria-hidden="true"></i>
                <span id="btn-enviar-texto">Enviar Mensagem</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- 7. RODAPE UNICO -->
  <footer>
    <div class="container footer-inner">
      <div class="footer-brand">
        ${renderLogo('footer')}
        <span class="footer-slogan">${escapeHtml(SITE_SLOGAN)}</span>
      </div>

      <p class="footer-copy">© 2026 CROMOFORTE. Todos os direitos reservados.</p>

      <nav class="footer-links" aria-label="Links rápidos do rodapé">
        <a href="#inicio">Início</a>
        <a href="#servicos">Serviços</a>
        <a href="#galeria">Galeria</a>
        <a href="#contato">Contato</a>
      </nav>
    </div>
  </footer>

  <!-- 8. BOTAO FLUTUANTE WHATSAPP -->
  <a
    href="${escapeHtml(whatsappHref)}"
    class="whatsapp-float"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Solicitar orçamento via WhatsApp"
  >
    <i data-lucide="message-circle" aria-hidden="true"></i>
    <span class="whatsapp-tooltip">Fale no WhatsApp</span>
  </a>

  <!-- Scripts -->
  <script src="https://unpkg.com/lucide@latest"></script>
  <script src="./assets/js/CROMOFORTE.js"></script>
</body>
</html>`;
}
