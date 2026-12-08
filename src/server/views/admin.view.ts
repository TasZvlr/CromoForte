import type { AuthenticatedAdmin } from '../middleware/auth.js';
import { renderViteAssetTags } from './assets.js';
import { FAVICON_DATA_URI, escapeHtml, renderLogo } from './logo.js';

export function renderAdminPage(csrfToken: string, admin: AuthenticatedAdmin | null): string {
  const { stylesHtml, scriptsHtml } = renderViteAssetTags('src/client/admin.ts');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Painel Administrativo | CROMOFORTE</title>
  <link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  ${stylesHtml}
</head>
<body
  data-csrf="${escapeHtml(csrfToken)}"
  data-authenticated="${admin ? 'true' : 'false'}"
  data-admin-name="${escapeHtml(admin?.name || '')}"
  data-admin-email="${escapeHtml(admin?.email || '')}"
>
  <header class="adm-topbar">
    <div class="adm-topbar-inner">
      <div class="adm-brand">
        <a href="/" aria-label="Voltar ao site público CROMOFORTE">${renderLogo('admin')}</a>
        <span class="adm-badge">Painel Administrativo</span>
      </div>
      <div class="adm-user-bar">
        <a href="/" class="adm-btn adm-btn--ghost">Ver Vitrine</a>
        <button type="button" id="adm-logout-btn" class="adm-btn adm-btn--danger" ${admin ? '' : 'hidden'}>
          <i data-lucide="log-out" aria-hidden="true"></i>
          <span>Sair</span>
        </button>
      </div>
    </div>
  </header>

  <main class="adm-main">
    <!-- TELA DE LOGIN -->
    <section id="adm-login-view" class="adm-login-wrap" ${admin ? 'hidden' : ''}>
      <div class="adm-card adm-login-card">
        <div class="adm-login-header">
          <i data-lucide="lock" aria-hidden="true"></i>
          <h1>Acesso Restrito CROMOFORTE</h1>
          <p>Autentique-se para gerenciar pedidos, orçamentos e catálogo técnico.</p>
        </div>

        <form id="adm-login-form" novalidate>
          <div class="adm-field">
            <label for="adm-email">E-mail Administrativo</label>
            <input type="email" id="adm-email" class="adm-input" autocomplete="username" required>
          </div>

          <div class="adm-field">
            <label for="adm-password">Senha</label>
            <input type="password" id="adm-password" class="adm-input" autocomplete="current-password" required>
          </div>

          <div id="adm-login-error" class="adm-alert adm-alert--error" hidden role="alert"></div>

          <button type="submit" id="adm-login-submit" class="adm-btn adm-btn--primary adm-btn--full">
            Entrar no Painel
          </button>
        </form>
      </div>
    </section>

    <!-- CONSOLE ADMINISTRATIVO -->
    <section id="adm-app-view" class="adm-console" ${admin ? '' : 'hidden'}>
      <div class="adm-kpis" id="adm-kpis">
        <div class="adm-kpi-card">
          <span class="adm-kpi-label">Orçamentos Pendentes</span>
          <strong class="adm-kpi-val" id="kpi-pending-quotes">0</strong>
        </div>
        <div class="adm-kpi-card">
          <span class="adm-kpi-label">Pedidos em Andamento</span>
          <strong class="adm-kpi-val" id="kpi-active-orders">0</strong>
        </div>
        <div class="adm-kpi-card">
          <span class="adm-kpi-label">Pedidos Concluídos</span>
          <strong class="adm-kpi-val" id="kpi-completed-orders">0</strong>
        </div>
        <div class="adm-kpi-card">
          <span class="adm-kpi-label">Projetos na Galeria</span>
          <strong class="adm-kpi-val" id="kpi-total-gallery">0</strong>
        </div>
      </div>

      <nav class="adm-tabs" role="tablist" aria-label="Módulos administrativos">
        <button type="button" class="adm-tab is-active" data-adm-tab="orders">Pedidos &amp; Etapas</button>
        <button type="button" class="adm-tab" data-adm-tab="quotes">Solicitações de Orçamento</button>
        <button type="button" class="adm-tab" data-adm-tab="services">Serviços</button>
        <button type="button" class="adm-tab" data-adm-tab="categories">Categorias</button>
        <button type="button" class="adm-tab" data-adm-tab="gallery">Galeria</button>
        <button type="button" class="adm-tab" data-adm-tab="before-after">Antes e Depois</button>
      </nav>

      <div id="adm-toast" class="adm-alert" hidden role="status" aria-live="polite"></div>

      <div id="adm-tab-content" class="adm-panel"></div>
    </section>
  </main>

  <footer>
    <p class="adm-footer-copy">© 2026 CROMOFORTE — Sistema Interno de Gestão Técnica.</p>
  </footer>

  ${scriptsHtml}
</body>
</html>`;
}
