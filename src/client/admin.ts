import './styles/admin.css';
import {
  CUSTOMER_SEGMENTS,
  ORDER_STAGES,
  PART_CONDITIONS,
  QUOTE_STATUSES,
  SUBSTRATE_MATERIALS,
  getOrderStageLabel,
} from '../shared/constants.js';
import type { AdminDashboardKpisDto, PublicCompanyProfileDto } from '../shared/types.js';
import { refreshAdminIcons } from './modules/adminIcons.js';
import { optimizeImageForUpload } from './modules/imageOptimize.js';

interface AdminServiceRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  iconName: string;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

interface AdminCategoryRow {
  id: number;
  slug: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

interface AdminGalleryRow {
  id: number;
  categoryId: number;
  serviceId: number | null;
  title: string;
  description: string;
  imagePath: string;
  altText: string;
  isActive: boolean;
  sortOrder: number;
}

interface AdminBeforeAfterRow {
  id: number;
  title: string;
  categoryLabel: string;
  description: string;
  beforeImagePath: string | null;
  afterImagePath: string | null;
  isActive: boolean;
  sortOrder: number;
}

interface AdminTestimonialRow {
  id: number;
  customerName: string;
  customerRoleOrCity: string;
  partOrVehicle: string;
  serviceTitle: string;
  rating: number;
  quoteText: string;
  isActive: boolean;
  sortOrder: number;
}

interface AdminQuoteRow {
  id: number;
  trackingCode: string;
  customerSegment: string;
  customerName: string;
  customerEmail: string;
  customerPhoneDigits: string;
  cityState: string;
  companyDocument: string;
  vehicleType: string;
  partName: string;
  substrateMaterial: string;
  serviceTitleSnapshot: string;
  partCondition: string;
  notes: string;
  status: string;
  createdAt: string;
  attachments: Array<{
    id: number;
    originalFilename: string;
    url: string;
  }>;
}

interface AdminOrderRow {
  id: number;
  trackingCode: string;
  customerName: string;
  customerPhoneDigits: string;
  partSummary: string;
  serviceTitle: string;
  currentStage: number;
  publicNote: string | null;
  internalNote: string | null;
  updatedAt: string;
}

interface PaginationPageInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface OverviewPayload {
  success: boolean;
  kpis: AdminDashboardKpisDto;
  company: PublicCompanyProfileDto;
  services: AdminServiceRow[];
  categories: AdminCategoryRow[];
  galleryItems: AdminGalleryRow[];
  beforeAfterItems: AdminBeforeAfterRow[];
  testimonials: AdminTestimonialRow[];
  quotes: AdminQuoteRow[];
  orders: AdminOrderRow[];
  pagination?: {
    limit: number;
    quotes: PaginationPageInfo;
    orders: PaginationPageInfo;
  };
}

const QUOTE_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente (Novo)',
  reviewing: 'Em análise técnica',
  converted: 'Aprovado / Em bancada',
  archived: 'Arquivado',
};

function slugifyText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function buildCustomerWhatsappUrl(phoneDigits: string, message: string): string {
  const clean = phoneDigits.replace(/\D+/g, '');
  const e164 = clean.startsWith('55') && clean.length >= 12 ? clean : `55${clean}`;
  return `https://wa.me/${e164}?text=${encodeURIComponent(message)}`;
}

document.addEventListener('DOMContentLoaded', () => {
  refreshAdminIcons();

  let csrfToken = document.body.dataset.csrf || '';
  let activeTab = 'orders';
  let state: OverviewPayload | null = null;
  let toastTimer: number | undefined;

  let ordersPage = 1;
  let ordersSearch = '';
  let ordersStage = '';
  let quotesPage = 1;
  let quotesSearch = '';
  let quotesStatus = '';

  const loginView = document.getElementById('adm-login-view');
  const appView = document.getElementById('adm-app-view');
  const ephemeralWarnEl = document.getElementById('adm-ephemeral-warning');
  const logoutBtn = document.getElementById('adm-logout-btn') as HTMLButtonElement | null;
  const loginForm = document.getElementById('adm-login-form') as HTMLFormElement | null;
  const loginError = document.getElementById('adm-login-error');
  const toastEl = document.getElementById('adm-toast');
  const contentEl = document.getElementById('adm-tab-content');
  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-adm-tab]'));

  function showToast(msg: string, isError = false): void {
    if (!toastEl) return;
    if (toastTimer !== undefined) {
      window.clearTimeout(toastTimer);
    }
    toastEl.hidden = false;
    toastEl.className = `adm-alert ${isError ? 'adm-alert--error' : 'adm-alert--success'}`;
    toastEl.textContent = msg;
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
      toastTimer = undefined;
    }, 4200);
  }

  function handleSessionExpired(): void {
    state = null;
    if (appView) appView.hidden = true;
    if (logoutBtn) logoutBtn.hidden = true;
    if (loginView) loginView.hidden = false;
    if (loginError) {
      loginError.hidden = false;
      loginError.textContent = 'Sessão expirada. Faça login novamente para continuar.';
    }
    void refreshSessionCsrf();
  }

  async function refreshSessionCsrf(): Promise<string> {
    try {
      const res = await fetch('/api/admin/session', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (!res.ok) return '';
      const data = (await res.json()) as {
        authenticated?: boolean;
        csrf_token?: string;
      };
      if (data.csrf_token) {
        csrfToken = data.csrf_token;
        document.body.dataset.csrf = data.csrf_token;
        return data.csrf_token;
      }
    } catch {
      // Ignora erro de rede; tratado pelo chamador
    }
    return '';
  }

  async function apiJson<T>(url: string, method: string, body?: unknown): Promise<T> {
    const isLoginRequest = url === '/api/admin/login';

    const execute = (): Promise<Response> =>
      fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

    let res = await execute();

    if (res.status === 403) {
      const renewed = await refreshSessionCsrf();
      if (renewed) {
        res = await execute();
      }
    }

    if (res.status === 401 && !isLoginRequest) {
      handleSessionExpired();
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const json = (await res.json()) as T & { message?: string };
    if (!res.ok) {
      throw new Error(json.message || `Erro HTTP ${res.status}`);
    }
    return json;
  }

  async function uploadPublicImage(rawFile: File): Promise<string> {
    const optimized = await optimizeImageForUpload(rawFile);

    const execute = (): Promise<Response> => {
      const fd = new FormData();
      fd.append('file', optimized);
      return fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-CSRF-Token': csrfToken },
        body: fd,
      });
    };

    let res = await execute();

    if (res.status === 403) {
      const renewed = await refreshSessionCsrf();
      if (renewed) {
        res = await execute();
      }
    }

    if (res.status === 401) {
      handleSessionExpired();
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const data = (await res.json()) as { success?: boolean; url?: string; message?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.message || 'Falha no upload da imagem.');
    }
    return data.url;
  }

  function updateKpis(kpis: AdminDashboardKpisDto): void {
    const setVal = (id: string, val: number): void => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setVal('kpi-pending-quotes', kpis.pendingQuotes);
    setVal('kpi-active-orders', kpis.activeOrders);
    setVal('kpi-completed-orders', kpis.completedOrders);
    setVal('kpi-total-gallery', kpis.totalGalleryProjects);

    if (ephemeralWarnEl) {
      ephemeralWarnEl.hidden = !kpis.isEphemeralDb;
    }
  }

  function buildOverviewUrl(): string {
    const params = new URLSearchParams();
    params.set('limit', '25');
    params.set('ordersPage', String(ordersPage));
    params.set('quotesPage', String(quotesPage));
    if (ordersSearch.trim()) params.set('ordersSearch', ordersSearch.trim());
    if (ordersStage.trim()) params.set('ordersStage', ordersStage.trim());
    if (quotesSearch.trim()) params.set('quotesSearch', quotesSearch.trim());
    if (quotesStatus.trim()) params.set('quotesStatus', quotesStatus.trim());
    return `/api/admin/overview?${params.toString()}`;
  }

  async function loadOverview(): Promise<void> {
    try {
      const data = await apiJson<OverviewPayload>(buildOverviewUrl(), 'GET');
      state = data;
      if (data.pagination) {
        ordersPage = data.pagination.orders.page;
        quotesPage = data.pagination.quotes.page;
      }
      updateKpis(data.kpis);
      renderCurrentTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar dados.', true);
    }
  }

  function renderPaginationBar(
    info: PaginationPageInfo | undefined,
    itemLabel: string,
    onPageChange: (nextPage: number) => void
  ): HTMLElement | null {
    if (!info || info.totalPages <= 1) return null;

    const bar = document.createElement('div');
    bar.className = 'adm-pagination';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'adm-btn adm-btn--ghost';
    prevBtn.textContent = 'Anterior';
    prevBtn.disabled = info.page <= 1;
    prevBtn.addEventListener('click', () => onPageChange(info.page - 1));

    const summary = document.createElement('span');
    summary.className = 'adm-meta';
    summary.textContent = `Página ${info.page} de ${info.totalPages} (${info.total} ${itemLabel})`;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'adm-btn adm-btn--ghost';
    nextBtn.textContent = 'Próxima';
    nextBtn.disabled = info.page >= info.totalPages;
    nextBtn.addEventListener('click', () => onPageChange(info.page + 1));

    bar.append(prevBtn, summary, nextBtn);
    return bar;
  }

  function renderOrdersTab(root: HTMLElement, data: OverviewPayload): void {
    const toolbar = document.createElement('form');
    toolbar.className = 'adm-toolbar';
    toolbar.innerHTML = `
      <div class="adm-field">
        <label for="adm-orders-search">Buscar pedido (protocolo, cliente ou peça)</label>
        <input type="search" id="adm-orders-search" name="ordersSearch" class="adm-input" placeholder="Ex.: CF-XXXX-XXXX ou nome do cliente">
      </div>
      <div class="adm-field" style="max-width:260px">
        <label for="adm-orders-stage">Filtrar por etapa</label>
        <select id="adm-orders-stage" name="ordersStage" class="adm-select">
          <option value="">Todas as etapas</option>
        </select>
      </div>
      <button type="submit" class="adm-btn adm-btn--primary">Filtrar</button>
      <button type="button" id="adm-orders-reset" class="adm-btn adm-btn--ghost">Limpar</button>
    `;

    const searchInput = toolbar.querySelector<HTMLInputElement>('#adm-orders-search');
    const stageFilterSel = toolbar.querySelector<HTMLSelectElement>('#adm-orders-stage');
    const resetBtn = toolbar.querySelector<HTMLButtonElement>('#adm-orders-reset');

    if (searchInput) searchInput.value = ordersSearch;
    if (stageFilterSel) {
      for (const st of ORDER_STAGES) {
        const opt = document.createElement('option');
        opt.value = String(st.stage);
        opt.textContent = `${st.stage}. ${st.label}`;
        opt.selected = ordersStage === String(st.stage);
        stageFilterSel.appendChild(opt);
      }
    }

    toolbar.addEventListener('submit', (e) => {
      e.preventDefault();
      ordersSearch = searchInput?.value.trim() || '';
      ordersStage = stageFilterSel?.value || '';
      ordersPage = 1;
      void loadOverview();
    });

    resetBtn?.addEventListener('click', () => {
      ordersSearch = '';
      ordersStage = '';
      ordersPage = 1;
      void loadOverview();
    });

    root.appendChild(toolbar);

    if (data.orders.length === 0) {
      const p = document.createElement('p');
      p.className = 'adm-meta';
      p.textContent =
        ordersSearch || ordersStage
          ? 'Nenhum pedido encontrado para o filtro aplicado.'
          : 'Nenhum pedido registrado até o momento.';
      root.appendChild(p);
      return;
    }

    const list = document.createElement('div');
    list.className = 'adm-list';

    for (const order of data.orders) {
      const card = document.createElement('div');
      card.className = 'adm-item';

      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const codeEl = document.createElement('span');
      codeEl.className = 'adm-code';
      codeEl.textContent = `${order.trackingCode} — ${order.partSummary}`;

      const metaRight = document.createElement('span');
      metaRight.className = 'adm-meta';
      metaRight.textContent = `Cliente: ${order.customerName} | Tel: ${order.customerPhoneDigits} | Serviço: ${order.serviceTitle}`;
      head.append(codeEl, metaRight);

      const controls = document.createElement('div');
      controls.className = 'adm-row-inline';

      const stageSelect = document.createElement('select');
      stageSelect.className = 'adm-select';
      stageSelect.id = `adm-order-stage-${order.id}`;
      stageSelect.setAttribute('aria-label', `Etapa do pedido ${order.trackingCode}`);
      stageSelect.style.maxWidth = '270px';
      for (const st of ORDER_STAGES) {
        const opt = document.createElement('option');
        opt.value = String(st.stage);
        opt.textContent = `${st.stage}. ${st.label}`;
        opt.selected = st.stage === order.currentStage;
        stageSelect.appendChild(opt);
      }

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.id = `adm-order-public-note-${order.id}`;
      noteInput.setAttribute('aria-label', `Nota pública do pedido ${order.trackingCode}`);
      noteInput.className = 'adm-input';
      noteInput.style.flex = '1';
      noteInput.style.minWidth = '220px';
      noteInput.placeholder = 'Nota pública visível ao cliente (opcional)';
      noteInput.value = order.publicNote || '';

      const internalInput = document.createElement('input');
      internalInput.type = 'text';
      internalInput.id = `adm-order-internal-note-${order.id}`;
      internalInput.setAttribute('aria-label', `Observação interna do pedido ${order.trackingCode}`);
      internalInput.className = 'adm-input';
      internalInput.style.flex = '1';
      internalInput.style.minWidth = '200px';
      internalInput.placeholder = 'Observação interna da oficina (privada)';
      internalInput.value = order.internalNote || '';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'adm-btn adm-btn--primary';
      saveBtn.textContent = 'Salvar Etapa';
      saveBtn.addEventListener('click', async () => {
        try {
          saveBtn.disabled = true;
          await apiJson(`/api/admin/orders/${order.id}/stage`, 'PATCH', {
            stage: Number(stageSelect.value),
            publicNote: noteInput.value.trim() || null,
            internalNote: internalInput.value.trim() || null,
          });
          showToast(`Pedido ${order.trackingCode} atualizado.`);
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao atualizar pedido.', true);
        } finally {
          saveBtn.disabled = false;
        }
      });

      const waMsg = `Olá ${order.customerName}! A *Cromoforte* informa que o protocolo *${order.trackingCode}* (${order.partSummary}) encontra-se na etapa: *${getOrderStageLabel(order.currentStage)}*.`;
      const waBtn = document.createElement('a');
      waBtn.href = buildCustomerWhatsappUrl(order.customerPhoneDigits, waMsg);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.className = 'adm-btn adm-btn--whatsapp';
      waBtn.textContent = 'Avisar no WhatsApp';

      controls.append(stageSelect, noteInput, internalInput, saveBtn, waBtn);
      card.append(head, controls);
      list.appendChild(card);
    }

    root.appendChild(list);

    const paginationBar = renderPaginationBar(data.pagination?.orders, 'pedidos', (nextPage) => {
      ordersPage = nextPage;
      void loadOverview();
    });
    if (paginationBar) root.appendChild(paginationBar);
  }

  function renderQuotesTab(root: HTMLElement, data: OverviewPayload): void {
    const toolbar = document.createElement('form');
    toolbar.className = 'adm-toolbar';
    toolbar.innerHTML = `
      <div class="adm-field">
        <label for="adm-quotes-search">Buscar orçamento (protocolo, cliente ou peça)</label>
        <input type="search" id="adm-quotes-search" name="quotesSearch" class="adm-input" placeholder="Ex.: CF-XXXX-XXXX ou nome do cliente">
      </div>
      <div class="adm-field" style="max-width:250px">
        <label for="adm-quotes-status">Filtrar por status</label>
        <select id="adm-quotes-status" name="quotesStatus" class="adm-select">
          <option value="">Todos os status</option>
        </select>
      </div>
      <button type="submit" class="adm-btn adm-btn--primary">Filtrar</button>
      <button type="button" id="adm-quotes-reset" class="adm-btn adm-btn--ghost">Limpar</button>
    `;

    const searchInput = toolbar.querySelector<HTMLInputElement>('#adm-quotes-search');
    const statusFilterSel = toolbar.querySelector<HTMLSelectElement>('#adm-quotes-status');
    const resetBtn = toolbar.querySelector<HTMLButtonElement>('#adm-quotes-reset');

    if (searchInput) searchInput.value = quotesSearch;
    if (statusFilterSel) {
      for (const st of QUOTE_STATUSES) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = QUOTE_STATUS_LABELS[st] || st;
        opt.selected = quotesStatus === st;
        statusFilterSel.appendChild(opt);
      }
    }

    toolbar.addEventListener('submit', (e) => {
      e.preventDefault();
      quotesSearch = searchInput?.value.trim() || '';
      quotesStatus = statusFilterSel?.value || '';
      quotesPage = 1;
      void loadOverview();
    });

    resetBtn?.addEventListener('click', () => {
      quotesSearch = '';
      quotesStatus = '';
      quotesPage = 1;
      void loadOverview();
    });

    root.appendChild(toolbar);

    if (data.quotes.length === 0) {
      const p = document.createElement('p');
      p.className = 'adm-meta';
      p.textContent =
        quotesSearch || quotesStatus
          ? 'Nenhum orçamento encontrado para o filtro aplicado.'
          : 'Nenhuma solicitação de orçamento recebida.';
      root.appendChild(p);
      return;
    }

    const list = document.createElement('div');
    list.className = 'adm-list';

    for (const q of data.quotes) {
      const card = document.createElement('div');
      card.className = 'adm-item';

      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const title = document.createElement('span');
      title.className = 'adm-code';
      title.textContent = `${q.trackingCode} — ${q.partName} (${q.serviceTitleSnapshot})`;

      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'adm-tags';

      const isB2b = q.customerSegment === 'industrial_b2b';
      const segBadge = document.createElement('span');
      segBadge.className = `adm-badge${isB2b ? ' adm-badge--b2b' : ''}`;
      segBadge.textContent =
        CUSTOMER_SEGMENTS.find((s) => s.value === q.customerSegment)?.shortLabel ||
        q.customerSegment;

      const statusSpan = document.createElement('span');
      statusSpan.className = 'adm-badge';
      statusSpan.textContent = QUOTE_STATUS_LABELS[q.status] || q.status;

      tagsWrap.append(segBadge, statusSpan);
      head.append(title, tagsWrap);

      const matLabel =
        SUBSTRATE_MATERIALS.find((m) => m.value === q.substrateMaterial)?.label ||
        q.substrateMaterial;
      const condLabel =
        PART_CONDITIONS.find((c) => c.value === q.partCondition)?.label || q.partCondition;

      const details = document.createElement('p');
      details.className = 'adm-meta';
      const b2bChunk = q.companyDocument ? ` | Empresa: ${q.companyDocument}` : '';
      const cityChunk = q.cityState ? ` | Cidade: ${q.cityState}` : '';
      const emailChunk = q.customerEmail ? ` | ${q.customerEmail}` : '';
      details.textContent = `${q.customerName}${b2bChunk}${cityChunk} | Tel: ${q.customerPhoneDigits}${emailChunk} | Material: ${matLabel} | Estado: ${condLabel}`;

      const notesP = document.createElement('p');
      notesP.style.fontSize = '0.88rem';
      notesP.textContent = q.notes;

      card.append(head, details, notesP);

      if (q.attachments.length > 0) {
        const thumbs = document.createElement('div');
        thumbs.className = 'adm-thumbs';
        for (const att of q.attachments) {
          const a = document.createElement('a');
          a.href = att.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = `Abrir foto em tamanho real: ${att.originalFilename}`;
          const img = document.createElement('img');
          img.src = att.url;
          img.alt = att.originalFilename;
          a.appendChild(img);
          thumbs.appendChild(a);
        }
        card.appendChild(thumbs);
      }

      const actions = document.createElement('div');
      actions.className = 'adm-row-inline';

      const statusSel = document.createElement('select');
      statusSel.id = `adm-quote-status-${q.id}`;
      statusSel.setAttribute('aria-label', `Status do orçamento ${q.trackingCode}`);
      statusSel.className = 'adm-select';
      statusSel.style.maxWidth = '230px';
      for (const st of QUOTE_STATUSES) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = QUOTE_STATUS_LABELS[st] || st;
        opt.selected = st === q.status;
        statusSel.appendChild(opt);
      }

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'adm-btn adm-btn--primary';
      applyBtn.textContent = 'Salvar Status';
      applyBtn.addEventListener('click', async () => {
        try {
          applyBtn.disabled = true;
          await apiJson(`/api/admin/quotes/${q.id}/status`, 'PATCH', {
            status: statusSel.value,
          });
          showToast(`Orçamento ${q.trackingCode} atualizado.`);
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao atualizar orçamento.', true);
        } finally {
          applyBtn.disabled = false;
        }
      });

      const waReplyMsg = `Olá ${q.customerName}! Aqui é da equipe técnica da *Cromoforte* (Salvador - BA). Recebemos sua solicitação *${q.trackingCode}* para a peça *${q.partName}*.`;
      const waReplyBtn = document.createElement('a');
      waReplyBtn.href = buildCustomerWhatsappUrl(q.customerPhoneDigits, waReplyMsg);
      waReplyBtn.target = '_blank';
      waReplyBtn.rel = 'noopener noreferrer';
      waReplyBtn.className = 'adm-btn adm-btn--whatsapp';
      waReplyBtn.textContent = 'Responder no WhatsApp';

      actions.append(statusSel, applyBtn, waReplyBtn);
      card.appendChild(actions);
      list.appendChild(card);
    }

    root.appendChild(list);

    const paginationBar = renderPaginationBar(data.pagination?.quotes, 'orçamentos', (nextPage) => {
      quotesPage = nextPage;
      void loadOverview();
    });
    if (paginationBar) root.appendChild(paginationBar);
  }

  function renderServicesTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    let editingService: AdminServiceRow | null = null;

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 id="adm-srv-heading" style="margin-bottom:1rem">Novo Serviço</h3>
      <div class="adm-field"><label for="adm-srv-title">Título</label><input id="adm-srv-title" name="title" class="adm-input" required></div>
      <div class="adm-field"><label for="adm-srv-icon">Ícone Lucide (ex: cog, sparkles, wrench, shield-check)</label><input id="adm-srv-icon" name="iconName" class="adm-input" value="cog" required></div>
      <div class="adm-field"><label for="adm-srv-desc">Descrição</label><textarea id="adm-srv-desc" name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label for="adm-srv-featured"><input id="adm-srv-featured" type="checkbox" name="isFeatured"> Destaque Industrial</label></div>
      <div class="adm-row-inline">
        <button type="submit" id="adm-srv-submit" class="adm-btn adm-btn--primary" style="flex:1">Adicionar Serviço</button>
        <button type="button" id="adm-srv-cancel" class="adm-btn adm-btn--ghost" hidden>Cancelar edição</button>
      </div>
    `;

    const headingEl = formCard.querySelector<HTMLElement>('#adm-srv-heading');
    const titleEl = formCard.querySelector<HTMLInputElement>('#adm-srv-title');
    const iconEl = formCard.querySelector<HTMLInputElement>('#adm-srv-icon');
    const descEl = formCard.querySelector<HTMLTextAreaElement>('#adm-srv-desc');
    const featEl = formCard.querySelector<HTMLInputElement>('#adm-srv-featured');
    const submitBtn = formCard.querySelector<HTMLButtonElement>('#adm-srv-submit');
    const cancelBtn = formCard.querySelector<HTMLButtonElement>('#adm-srv-cancel');

    function resetServiceForm(): void {
      editingService = null;
      formCard.reset();
      if (iconEl) iconEl.value = 'cog';
      if (headingEl) headingEl.textContent = 'Novo Serviço';
      if (submitBtn) submitBtn.textContent = 'Adicionar Serviço';
      if (cancelBtn) cancelBtn.hidden = true;
    }

    cancelBtn?.addEventListener('click', resetServiceForm);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const title = String(fd.get('title') || '').trim();
      const payload = {
        title,
        slug: editingService ? editingService.slug : slugifyText(title),
        iconName: String(fd.get('iconName') || 'cog').trim(),
        description: String(fd.get('description') || '').trim(),
        isFeatured: fd.get('isFeatured') === 'on',
        isActive: editingService ? editingService.isActive : true,
        sortOrder: editingService ? editingService.sortOrder : data.services.length + 1,
      };
      try {
        if (editingService) {
          await apiJson(`/api/admin/services/${editingService.id}`, 'PUT', payload);
          showToast('Serviço atualizado.');
        } else {
          await apiJson('/api/admin/services', 'POST', payload);
          showToast('Serviço cadastrado.');
        }
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar serviço.', true);
      }
    });

    const list = document.createElement('div');
    list.className = 'adm-list';
    for (const s of data.services) {
      const item = document.createElement('div');
      item.className = 'adm-item';
      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const strong = document.createElement('strong');
      strong.textContent = s.title;

      const actions = document.createElement('div');
      actions.className = 'adm-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'adm-btn adm-btn--ghost';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        editingService = s;
        if (titleEl) titleEl.value = s.title;
        if (iconEl) iconEl.value = s.iconName;
        if (descEl) descEl.value = s.description;
        if (featEl) featEl.checked = s.isFeatured;
        if (headingEl) headingEl.textContent = `Editando: ${s.title}`;
        if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
        if (cancelBtn) cancelBtn.hidden = false;
        titleEl?.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Deseja realmente excluir o serviço "${s.title}"?`)) return;
        try {
          await apiJson(`/api/admin/services/${s.id}`, 'DELETE');
          showToast('Serviço removido.');
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao excluir serviço.', true);
        }
      });

      actions.append(editBtn, delBtn);
      head.append(strong, actions);

      const desc = document.createElement('p');
      desc.className = 'adm-meta';
      desc.textContent = s.description;
      item.append(head, desc);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderCategoriesTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    let editingCategory: AdminCategoryRow | null = null;

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 id="adm-cat-heading" style="margin-bottom:1rem">Nova Categoria</h3>
      <div class="adm-field"><label for="adm-cat-name">Nome da Categoria</label><input id="adm-cat-name" name="name" class="adm-input" required></div>
      <div class="adm-field"><label for="adm-cat-slug">Slug (opcional — gerado automaticamente)</label><input id="adm-cat-slug" name="slug" class="adm-input" placeholder="ex: carros-classicos"></div>
      <div class="adm-row-inline">
        <button type="submit" id="adm-cat-submit" class="adm-btn adm-btn--primary" style="flex:1">Criar Categoria</button>
        <button type="button" id="adm-cat-cancel" class="adm-btn adm-btn--ghost" hidden>Cancelar edição</button>
      </div>
    `;

    const headingEl = formCard.querySelector<HTMLElement>('#adm-cat-heading');
    const nameEl = formCard.querySelector<HTMLInputElement>('#adm-cat-name');
    const slugEl = formCard.querySelector<HTMLInputElement>('#adm-cat-slug');
    const submitBtn = formCard.querySelector<HTMLButtonElement>('#adm-cat-submit');
    const cancelBtn = formCard.querySelector<HTMLButtonElement>('#adm-cat-cancel');

    function resetCategoryForm(): void {
      editingCategory = null;
      formCard.reset();
      if (headingEl) headingEl.textContent = 'Nova Categoria';
      if (submitBtn) submitBtn.textContent = 'Criar Categoria';
      if (cancelBtn) cancelBtn.hidden = true;
    }

    cancelBtn?.addEventListener('click', resetCategoryForm);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const name = String(fd.get('name') || '').trim();
      const rawSlug = String(fd.get('slug') || '').trim();
      const payload = {
        name,
        slug: rawSlug ? slugifyText(rawSlug) : slugifyText(name),
        isActive: editingCategory ? editingCategory.isActive : true,
        sortOrder: editingCategory ? editingCategory.sortOrder : data.categories.length + 1,
      };
      try {
        if (editingCategory) {
          await apiJson(`/api/admin/categories/${editingCategory.id}`, 'PUT', payload);
          showToast('Categoria atualizada.');
        } else {
          await apiJson('/api/admin/categories', 'POST', payload);
          showToast('Categoria adicionada.');
        }
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar categoria.', true);
      }
    });

    const list = document.createElement('div');
    list.className = 'adm-list';
    for (const c of data.categories) {
      const item = document.createElement('div');
      item.className = 'adm-item';
      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const strong = document.createElement('strong');
      strong.textContent = `${c.name} (${c.slug})`;

      const actions = document.createElement('div');
      actions.className = 'adm-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'adm-btn adm-btn--ghost';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        editingCategory = c;
        if (nameEl) nameEl.value = c.name;
        if (slugEl) slugEl.value = c.slug;
        if (headingEl) headingEl.textContent = `Editando: ${c.name}`;
        if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
        if (cancelBtn) cancelBtn.hidden = false;
        nameEl?.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Deseja realmente excluir a categoria "${c.name}"?`)) return;
        try {
          await apiJson(`/api/admin/categories/${c.id}`, 'DELETE');
          showToast('Categoria excluída.');
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao excluir categoria.', true);
        }
      });

      actions.append(editBtn, delBtn);
      head.append(strong, actions);
      item.appendChild(head);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderGalleryTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    let editingItem: AdminGalleryRow | null = null;

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 id="adm-gal-heading" style="margin-bottom:1rem">Novo Projeto na Galeria</h3>
      <div class="adm-field"><label for="adm-gal-cat">Categoria</label><select id="adm-gal-cat" name="categoryId" class="adm-select" required></select></div>
      <div class="adm-field"><label for="adm-gal-srv">Serviço Vinculado (pré-seleciona no botão "Orçar peça parecida")</label><select id="adm-gal-srv" name="serviceId" class="adm-select"></select></div>
      <div class="adm-field"><label for="adm-gal-title">Título da Peça</label><input id="adm-gal-title" name="title" class="adm-input" required></div>
      <div class="adm-field"><label for="adm-gal-desc">Descrição Técnica</label><textarea id="adm-gal-desc" name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field">
        <label for="adm-gal-file" id="adm-gal-file-label">Upload de Foto Real (JPEG/PNG/WebP)</label>
        <input id="adm-gal-file" type="file" name="imageFile" accept="image/jpeg,image/png,image/webp" class="adm-input" required>
      </div>
      <div class="adm-row-inline">
        <button type="submit" id="adm-gal-submit" class="adm-btn adm-btn--primary" style="flex:1">Publicar na Galeria</button>
        <button type="button" id="adm-gal-cancel" class="adm-btn adm-btn--ghost" hidden>Cancelar edição</button>
      </div>
    `;

    const headingEl = formCard.querySelector<HTMLElement>('#adm-gal-heading');
    const categorySelect = formCard.querySelector<HTMLSelectElement>('#adm-gal-cat');
    const serviceSelect = formCard.querySelector<HTMLSelectElement>('#adm-gal-srv');
    const titleEl = formCard.querySelector<HTMLInputElement>('#adm-gal-title');
    const descEl = formCard.querySelector<HTMLTextAreaElement>('#adm-gal-desc');
    const fileEl = formCard.querySelector<HTMLInputElement>('#adm-gal-file');
    const fileLabelEl = formCard.querySelector<HTMLLabelElement>('#adm-gal-file-label');
    const submitBtn = formCard.querySelector<HTMLButtonElement>('#adm-gal-submit');
    const cancelBtn = formCard.querySelector<HTMLButtonElement>('#adm-gal-cancel');

    if (categorySelect) {
      for (const c of data.categories) {
        const opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = c.name;
        categorySelect.appendChild(opt);
      }
    }

    if (serviceSelect) {
      const noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = 'Sem vínculo específico';
      serviceSelect.appendChild(noneOpt);
      for (const s of data.services) {
        const opt = document.createElement('option');
        opt.value = String(s.id);
        opt.textContent = s.title;
        serviceSelect.appendChild(opt);
      }
    }

    function resetGalleryForm(): void {
      editingItem = null;
      formCard.reset();
      if (fileEl) fileEl.required = true;
      if (fileLabelEl) fileLabelEl.textContent = 'Upload de Foto Real (JPEG/PNG/WebP)';
      if (headingEl) headingEl.textContent = 'Novo Projeto na Galeria';
      if (submitBtn) submitBtn.textContent = 'Publicar na Galeria';
      if (cancelBtn) cancelBtn.hidden = true;
    }

    cancelBtn?.addEventListener('click', resetGalleryForm);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const file = fd.get('imageFile') as File | null;
      const hasNewFile = Boolean(file && file.size > 0);
      if (!editingItem && !hasNewFile) {
        showToast('Selecione uma imagem válida.', true);
        return;
      }
      try {
        const imagePath =
          hasNewFile && file ? await uploadPublicImage(file) : (editingItem?.imagePath ?? '');
        const title = String(fd.get('title') || '').trim();
        const rawSrvId = String(fd.get('serviceId') || '').trim();
        const payload = {
          categoryId: Number(fd.get('categoryId')),
          serviceId: rawSrvId ? Number(rawSrvId) : null,
          title,
          description: String(fd.get('description') || '').trim(),
          imagePath,
          altText: `${title} — Cromoforte`,
          isActive: editingItem ? editingItem.isActive : true,
          sortOrder: editingItem ? editingItem.sortOrder : data.galleryItems.length + 1,
        };

        if (editingItem) {
          await apiJson(`/api/admin/gallery/${editingItem.id}`, 'PUT', payload);
          showToast('Projeto da galeria atualizado.');
        } else {
          await apiJson('/api/admin/gallery', 'POST', payload);
          showToast('Projeto adicionado à galeria.');
        }
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar projeto.', true);
      }
    });

    const list = document.createElement('div');
    list.className = 'adm-list';
    for (const g of data.galleryItems) {
      const item = document.createElement('div');
      item.className = 'adm-item';
      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const strong = document.createElement('strong');
      strong.textContent = g.title;

      const actions = document.createElement('div');
      actions.className = 'adm-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'adm-btn adm-btn--ghost';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        editingItem = g;
        if (categorySelect) categorySelect.value = String(g.categoryId);
        if (serviceSelect) serviceSelect.value = g.serviceId ? String(g.serviceId) : '';
        if (titleEl) titleEl.value = g.title;
        if (descEl) descEl.value = g.description;
        if (fileEl) {
          fileEl.value = '';
          fileEl.required = false;
        }
        if (fileLabelEl) {
          fileLabelEl.textContent = 'Nova Foto (Opcional — mantém a foto atual se vazio)';
        }
        if (headingEl) headingEl.textContent = `Editando: ${g.title}`;
        if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
        if (cancelBtn) cancelBtn.hidden = false;
        titleEl?.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Deseja realmente excluir o projeto "${g.title}" da galeria?`)) return;
        try {
          await apiJson(`/api/admin/gallery/${g.id}`, 'DELETE');
          showToast('Projeto removido da galeria.');
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao excluir projeto.', true);
        }
      });

      actions.append(editBtn, delBtn);
      head.append(strong, actions);

      const desc = document.createElement('p');
      desc.className = 'adm-meta';
      desc.textContent = g.description;
      item.append(head, desc);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderBeforeAfterTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    let editingBa: AdminBeforeAfterRow | null = null;

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 id="adm-ba-heading" style="margin-bottom:1rem">Novo Comparativo Antes e Depois</h3>
      <div class="adm-field"><label for="adm-ba-title">Título da Peça</label><input id="adm-ba-title" name="title" class="adm-input" required></div>
      <div class="adm-field"><label for="adm-ba-cat">Rótulo de Segmento</label><input id="adm-ba-cat" name="categoryLabel" class="adm-input" placeholder="Ex: Restauração Automotiva" required></div>
      <div class="adm-field"><label for="adm-ba-desc">Descrição</label><textarea id="adm-ba-desc" name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label for="adm-ba-before" id="adm-ba-before-label">Foto ANTES (Opcional — usa ilustração provisória se vazio)</label><input id="adm-ba-before" type="file" name="beforeFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
      <div class="adm-field"><label for="adm-ba-after" id="adm-ba-after-label">Foto DEPOIS (Opcional — usa ilustração provisória se vazio)</label><input id="adm-ba-after" type="file" name="afterFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
      <div class="adm-row-inline">
        <button type="submit" id="adm-ba-submit" class="adm-btn adm-btn--primary" style="flex:1">Salvar Comparativo</button>
        <button type="button" id="adm-ba-cancel" class="adm-btn adm-btn--ghost" hidden>Cancelar edição</button>
      </div>
    `;

    const headingEl = formCard.querySelector<HTMLElement>('#adm-ba-heading');
    const titleEl = formCard.querySelector<HTMLInputElement>('#adm-ba-title');
    const catEl = formCard.querySelector<HTMLInputElement>('#adm-ba-cat');
    const descEl = formCard.querySelector<HTMLTextAreaElement>('#adm-ba-desc');
    const beforeLabelEl = formCard.querySelector<HTMLLabelElement>('#adm-ba-before-label');
    const afterLabelEl = formCard.querySelector<HTMLLabelElement>('#adm-ba-after-label');
    const submitBtn = formCard.querySelector<HTMLButtonElement>('#adm-ba-submit');
    const cancelBtn = formCard.querySelector<HTMLButtonElement>('#adm-ba-cancel');

    function resetBaForm(): void {
      editingBa = null;
      formCard.reset();
      if (headingEl) headingEl.textContent = 'Novo Comparativo Antes e Depois';
      if (beforeLabelEl) {
        beforeLabelEl.textContent = 'Foto ANTES (Opcional — usa ilustração provisória se vazio)';
      }
      if (afterLabelEl) {
        afterLabelEl.textContent = 'Foto DEPOIS (Opcional — usa ilustração provisória se vazio)';
      }
      if (submitBtn) submitBtn.textContent = 'Salvar Comparativo';
      if (cancelBtn) cancelBtn.hidden = true;
    }

    cancelBtn?.addEventListener('click', resetBaForm);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const beforeFile = fd.get('beforeFile') as File | null;
      const afterFile = fd.get('afterFile') as File | null;
      try {
        const beforeUrl =
          beforeFile && beforeFile.size > 0
            ? await uploadPublicImage(beforeFile)
            : (editingBa?.beforeImagePath ?? null);
        const afterUrl =
          afterFile && afterFile.size > 0
            ? await uploadPublicImage(afterFile)
            : (editingBa?.afterImagePath ?? null);

        const payload = {
          title: String(fd.get('title') || '').trim(),
          categoryLabel: String(fd.get('categoryLabel') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          beforeImagePath: beforeUrl,
          afterImagePath: afterUrl,
          isActive: editingBa ? editingBa.isActive : true,
          sortOrder: editingBa ? editingBa.sortOrder : data.beforeAfterItems.length + 1,
        };

        if (editingBa) {
          await apiJson(`/api/admin/before-after/${editingBa.id}`, 'PUT', payload);
          showToast('Comparativo atualizado.');
        } else {
          await apiJson('/api/admin/before-after', 'POST', payload);
          showToast('Comparativo cadastrado.');
        }
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar comparativo.', true);
      }
    });

    const list = document.createElement('div');
    list.className = 'adm-list';
    for (const ba of data.beforeAfterItems) {
      const item = document.createElement('div');
      item.className = 'adm-item';
      const head = document.createElement('div');
      head.className = 'adm-item-head';
      const strong = document.createElement('strong');
      strong.textContent = `${ba.title} (${ba.categoryLabel})`;

      const actions = document.createElement('div');
      actions.className = 'adm-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'adm-btn adm-btn--ghost';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        editingBa = ba;
        if (titleEl) titleEl.value = ba.title;
        if (catEl) catEl.value = ba.categoryLabel;
        if (descEl) descEl.value = ba.description;
        if (headingEl) headingEl.textContent = `Editando: ${ba.title}`;
        if (beforeLabelEl) {
          beforeLabelEl.textContent = 'Nova Foto ANTES (Opcional — mantém a atual se vazio)';
        }
        if (afterLabelEl) {
          afterLabelEl.textContent = 'Nova Foto DEPOIS (Opcional — mantém a atual se vazio)';
        }
        if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
        if (cancelBtn) cancelBtn.hidden = false;
        titleEl?.focus();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Deseja realmente excluir o comparativo "${ba.title}"?`)) return;
        try {
          await apiJson(`/api/admin/before-after/${ba.id}`, 'DELETE');
          showToast('Comparativo removido.');
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao excluir comparativo.', true);
        }
      });

      actions.append(editBtn, delBtn);
      head.append(strong, actions);

      const desc = document.createElement('p');
      desc.className = 'adm-meta';
      desc.textContent = ba.description;
      item.append(head, desc);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderTestimonialsTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    let editingTestimonial: AdminTestimonialRow | null = null;

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 id="adm-test-heading" style="margin-bottom:0.5rem">Cadastrar Depoimento Real</h3>
      <p class="adm-meta" style="margin-bottom:1rem">A seção pública de avaliações só aparece no site quando houver depoimentos reais cadastrados ou link oficial do Google.</p>
      <div class="adm-field"><label for="adm-test-name">Nome do Cliente ou Empresa</label><input id="adm-test-name" name="customerName" class="adm-input" placeholder="Ex: Carlos Mendes / Oficina Clássicos BA" required></div>
      <div class="adm-field"><label for="adm-test-city">Cidade ou Perfil (Opcional)</label><input id="adm-test-city" name="customerRoleOrCity" class="adm-input" placeholder="Ex: Salvador - BA"></div>
      <div class="adm-field"><label for="adm-test-part">Peça ou Veículo Atendido</label><input id="adm-test-part" name="partOrVehicle" class="adm-input" placeholder="Ex: Para-choques Opala 1978" required></div>
      <div class="adm-field"><label for="adm-test-service">Serviço Executado (Opcional)</label><input id="adm-test-service" name="serviceTitle" class="adm-input" placeholder="Ex: Cromagem Decorativa"></div>
      <div class="adm-field"><label for="adm-test-rating">Nota (1 a 5 estrelas)</label><select id="adm-test-rating" name="rating" class="adm-select"><option value="5" selected>5 Estrelas</option><option value="4">4 Estrelas</option><option value="3">3 Estrelas</option><option value="2">2 Estrelas</option><option value="1">1 Estrela</option></select></div>
      <div class="adm-field"><label for="adm-test-quote">Relato do Cliente</label><textarea id="adm-test-quote" name="quoteText" class="adm-textarea" required></textarea></div>
      <div class="adm-row-inline">
        <button type="submit" id="adm-test-submit" class="adm-btn adm-btn--primary" style="flex:1">Publicar Depoimento</button>
        <button type="button" id="adm-test-cancel" class="adm-btn adm-btn--ghost" hidden>Cancelar edição</button>
      </div>
    `;

    const headingEl = formCard.querySelector<HTMLElement>('#adm-test-heading');
    const nameEl = formCard.querySelector<HTMLInputElement>('#adm-test-name');
    const cityEl = formCard.querySelector<HTMLInputElement>('#adm-test-city');
    const partEl = formCard.querySelector<HTMLInputElement>('#adm-test-part');
    const serviceEl = formCard.querySelector<HTMLInputElement>('#adm-test-service');
    const ratingEl = formCard.querySelector<HTMLSelectElement>('#adm-test-rating');
    const quoteEl = formCard.querySelector<HTMLTextAreaElement>('#adm-test-quote');
    const submitBtn = formCard.querySelector<HTMLButtonElement>('#adm-test-submit');
    const cancelBtn = formCard.querySelector<HTMLButtonElement>('#adm-test-cancel');

    function resetTestimonialForm(): void {
      editingTestimonial = null;
      formCard.reset();
      if (ratingEl) ratingEl.value = '5';
      if (headingEl) headingEl.textContent = 'Cadastrar Depoimento Real';
      if (submitBtn) submitBtn.textContent = 'Publicar Depoimento';
      if (cancelBtn) cancelBtn.hidden = true;
    }

    cancelBtn?.addEventListener('click', resetTestimonialForm);

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const payload = {
        customerName: String(fd.get('customerName') || '').trim(),
        customerRoleOrCity: String(fd.get('customerRoleOrCity') || '').trim(),
        partOrVehicle: String(fd.get('partOrVehicle') || '').trim(),
        serviceTitle: String(fd.get('serviceTitle') || '').trim(),
        rating: Number(fd.get('rating') || 5),
        quoteText: String(fd.get('quoteText') || '').trim(),
        isActive: editingTestimonial ? editingTestimonial.isActive : true,
        sortOrder: editingTestimonial ? editingTestimonial.sortOrder : data.testimonials.length + 1,
      };
      try {
        if (editingTestimonial) {
          await apiJson(`/api/admin/testimonials/${editingTestimonial.id}`, 'PUT', payload);
          showToast('Depoimento atualizado com sucesso.');
        } else {
          await apiJson('/api/admin/testimonials', 'POST', payload);
          showToast('Depoimento publicado com sucesso.');
        }
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar depoimento.', true);
      }
    });

    const list = document.createElement('div');
    list.className = 'adm-list';
    if (data.testimonials.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'adm-meta';
      empty.textContent =
        'Nenhum depoimento cadastrado ainda. A seção permanece oculta no site até o primeiro cadastro real.';
      list.appendChild(empty);
    } else {
      for (const t of data.testimonials) {
        const item = document.createElement('div');
        item.className = 'adm-item';
        const head = document.createElement('div');
        head.className = 'adm-item-head';
        const strong = document.createElement('strong');
        strong.textContent = `${t.customerName} — ${t.partOrVehicle} (${t.rating}★)`;

        const actions = document.createElement('div');
        actions.className = 'adm-item-actions';

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'adm-btn adm-btn--ghost';
        editBtn.textContent = 'Editar';
        editBtn.addEventListener('click', () => {
          editingTestimonial = t;
          if (nameEl) nameEl.value = t.customerName;
          if (cityEl) cityEl.value = t.customerRoleOrCity;
          if (partEl) partEl.value = t.partOrVehicle;
          if (serviceEl) serviceEl.value = t.serviceTitle;
          if (ratingEl) ratingEl.value = String(t.rating);
          if (quoteEl) quoteEl.value = t.quoteText;
          if (headingEl) headingEl.textContent = `Editando depoimento de ${t.customerName}`;
          if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
          if (cancelBtn) cancelBtn.hidden = false;
          nameEl?.focus();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'adm-btn adm-btn--danger';
        delBtn.textContent = 'Excluir';
        delBtn.addEventListener('click', async () => {
          if (!window.confirm(`Deseja realmente excluir o depoimento de "${t.customerName}"?`)) {
            return;
          }
          try {
            await apiJson(`/api/admin/testimonials/${t.id}`, 'DELETE');
            showToast('Depoimento removido.');
            await loadOverview();
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Erro ao excluir depoimento.', true);
          }
        });

        actions.append(editBtn, delBtn);
        head.append(strong, actions);

        const quoteP = document.createElement('p');
        quoteP.className = 'adm-meta';
        quoteP.textContent = `“${t.quoteText}”`;
        item.append(head, quoteP);
        list.appendChild(item);
      }
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderSettingsTab(root: HTMLElement, data: OverviewPayload): void {
    const c = data.company;
    const card = document.createElement('form');
    card.className = 'adm-card';
    card.style.maxWidth = '880px';

    card.innerHTML = `
      <h3 style="margin-bottom:0.4rem">Identidade Oficial &amp; Dados Comerciais da Cromoforte</h3>
      <p class="adm-meta" style="margin-bottom:1.25rem">Campos deixados em branco ficam ocultos no site público automaticamente, sem exibir informações falsas.</p>

      <div class="adm-field">
        <label for="adm-logo-url">Logo Oficial da Cromoforte (envie PNG/WebP/JPEG ou restaure a logo padrão)</label>
        <div id="adm-logo-preview-box" class="adm-logo-preview"></div>
        <div class="adm-row-inline">
          <input type="file" id="adm-logo-file" aria-label="Enviar arquivo de imagem da logo" accept="image/jpeg,image/png,image/webp" class="adm-input" style="max-width:340px">
          <input type="text" name="logoUrl" id="adm-logo-url" class="adm-input" style="flex:1" placeholder="URL da logo (preenchido automaticamente no upload)">
          <button type="button" id="adm-logo-clear" class="adm-btn adm-btn--ghost">Restaurar Logo Padrão</button>
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label for="adm-set-whatsapp">WhatsApp Oficial com DDI + DDD (apenas números)</label>
          <input id="adm-set-whatsapp" name="whatsappE164" class="adm-input" required>
        </div>
        <div class="adm-field">
          <label for="adm-set-phone">Telefone / WhatsApp para Exibição</label>
          <input id="adm-set-phone" name="phoneDisplay" class="adm-input" required>
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label for="adm-set-city">Cidade / Região Base</label>
          <input id="adm-set-city" name="cityRegion" class="adm-input" required>
        </div>
        <div class="adm-field">
          <label for="adm-set-email">E-mail Corporativo (deixe vazio até definir)</label>
          <input id="adm-set-email" type="email" name="email" class="adm-input" placeholder="contato@cromoforte.com.br">
        </div>
      </div>

      <div class="adm-field">
        <label for="adm-set-shipping"><input id="adm-set-shipping" type="checkbox" name="acceptsNationalShipping"> Exibir selo de recebimento nacional via Correios e Transportadoras</label>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label for="adm-set-address">Endereço Físico Completo (deixe vazio até definir)</label>
          <input id="adm-set-address" name="address" class="adm-input" placeholder="Rua, número, bairro — Salvador - BA">
        </div>
        <div class="adm-field">
          <label for="adm-set-hours">Horário de Funcionamento (deixe vazio até definir)</label>
          <input id="adm-set-hours" name="businessHours" class="adm-input" placeholder="Ex: Seg a Sex, 08h às 17h30">
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label for="adm-set-years">Selo de Experiência / Trajetória (Opcional — ex: "12 Anos")</label>
          <input id="adm-set-years" name="yearsExperienceLabel" class="adm-input" placeholder="Deixe vazio para não exibir número">
        </div>
        <div class="adm-field">
          <label for="adm-set-rating">Rótulo de Nota no Google (Opcional — ex: "4.9 ★ no Google Maps")</label>
          <input id="adm-set-rating" name="googleRatingLabel" class="adm-input">
        </div>
      </div>

      <div class="adm-field">
        <label for="adm-set-google">Link Oficial do Perfil no Google Maps / Google Empresas (Opcional)</label>
        <input id="adm-set-google" name="googleReviewsUrl" class="adm-input" placeholder="https://g.page/...">
      </div>

      <div class="adm-field">
        <label for="adm-set-about">História / Apresentação Institucional (deixe vazio para manter o texto técnico padrão)</label>
        <textarea id="adm-set-about" name="aboutHistory" class="adm-textarea" rows="4"></textarea>
      </div>

      <button type="submit" id="adm-save-settings" class="adm-btn adm-btn--primary">Salvar Configurações da Empresa</button>
    `;

    const setField = (name: string, val: string): void => {
      const el = card.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | null;
      if (el) el.value = val;
    };

    setField('logoUrl', c.logoUrl);
    setField('whatsappE164', c.whatsappE164);
    setField('phoneDisplay', c.phoneDisplay);
    setField('cityRegion', c.cityRegion);
    setField('email', c.email);
    setField('address', c.address);
    setField('businessHours', c.businessHours);
    setField('yearsExperienceLabel', c.yearsExperienceLabel);
    setField('googleRatingLabel', c.googleRatingLabel);
    setField('googleReviewsUrl', c.googleReviewsUrl);
    setField('aboutHistory', c.aboutHistory);

    const shippingChk = card.elements.namedItem('acceptsNationalShipping') as HTMLInputElement | null;
    if (shippingChk) shippingChk.checked = c.acceptsNationalShipping;

    const previewBox = card.querySelector<HTMLElement>('#adm-logo-preview-box');
    const logoUrlInput = card.querySelector<HTMLInputElement>('#adm-logo-url');
    const logoFileInput = card.querySelector<HTMLInputElement>('#adm-logo-file');
    const logoClearBtn = card.querySelector<HTMLButtonElement>('#adm-logo-clear');

    function isSafePreviewUrl(url: string): boolean {
      return /^\/(?:media|images)\/[a-zA-Z0-9._-]+$/.test(url) || /^https:\/\/[^\s]+$/i.test(url);
    }

    function refreshLogoPreview(): void {
      if (!previewBox) return;
      previewBox.textContent = '';
      const currentUrl = logoUrlInput?.value.trim() || '';
      if (currentUrl && isSafePreviewUrl(currentUrl)) {
        const img = document.createElement('img');
        img.src = currentUrl;
        img.alt = 'Logo Cromoforte';
        previewBox.appendChild(img);
      } else if (!currentUrl) {
        const img = document.createElement('img');
        img.src = '/images/logo-cromoforte.webp';
        img.alt = 'Logo Padrão Cromoforte';
        previewBox.appendChild(img);
      } else {
        const span = document.createElement('span');
        span.className = 'adm-meta';
        span.textContent = 'URL de logo inválida (use /media/, /images/ ou https://)';
        previewBox.appendChild(span);
      }
    }

    refreshLogoPreview();

    logoUrlInput?.addEventListener('input', refreshLogoPreview);

    logoClearBtn?.addEventListener('click', () => {
      if (logoUrlInput) logoUrlInput.value = '';
      if (logoFileInput) logoFileInput.value = '';
      refreshLogoPreview();
    });

    logoFileInput?.addEventListener('change', async () => {
      const file = logoFileInput.files?.[0];
      if (!file) return;
      try {
        showToast('Enviando logo oficial...');
        const uploadedUrl = await uploadPublicImage(file);
        if (logoUrlInput) logoUrlInput.value = uploadedUrl;
        refreshLogoPreview();
        showToast('Logo enviada! Clique em "Salvar Configurações da Empresa" para aplicar.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro no upload da logo.', true);
      }
    });

    card.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(card);
      try {
        await apiJson('/api/admin/company-settings', 'PUT', {
          logoUrl: String(fd.get('logoUrl') || '').trim(),
          whatsappE164: String(fd.get('whatsappE164') || '').trim(),
          phoneDisplay: String(fd.get('phoneDisplay') || '').trim(),
          cityRegion: String(fd.get('cityRegion') || '').trim(),
          acceptsNationalShipping: fd.get('acceptsNationalShipping') === 'on',
          email: String(fd.get('email') || '').trim(),
          address: String(fd.get('address') || '').trim(),
          businessHours: String(fd.get('businessHours') || '').trim(),
          yearsExperienceLabel: String(fd.get('yearsExperienceLabel') || '').trim(),
          googleRatingLabel: String(fd.get('googleRatingLabel') || '').trim(),
          googleReviewsUrl: String(fd.get('googleReviewsUrl') || '').trim(),
          aboutHistory: String(fd.get('aboutHistory') || '').trim(),
        });
        showToast('Configurações institucionais atualizadas no site!');
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar configurações.', true);
      }
    });

    root.appendChild(card);
  }

  function renderCurrentTab(): void {
    if (!contentEl || !state) return;
    contentEl.textContent = '';

    if (activeTab === 'orders') renderOrdersTab(contentEl, state);
    else if (activeTab === 'quotes') renderQuotesTab(contentEl, state);
    else if (activeTab === 'services') renderServicesTab(contentEl, state);
    else if (activeTab === 'categories') renderCategoriesTab(contentEl, state);
    else if (activeTab === 'gallery') renderGalleryTab(contentEl, state);
    else if (activeTab === 'before-after') renderBeforeAfterTab(contentEl, state);
    else if (activeTab === 'testimonials') renderTestimonialsTab(contentEl, state);
    else if (activeTab === 'settings') renderSettingsTab(contentEl, state);

    refreshAdminIcons();
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.admTab || 'orders';
      tabBtns.forEach((b) => {
        const isSelected = b === btn;
        b.classList.toggle('is-active', isSelected);
        b.setAttribute('aria-selected', String(isSelected));
      });
      if (contentEl && btn.id) {
        contentEl.setAttribute('aria-labelledby', btn.id);
      }
      renderCurrentTab();
    });
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (loginError) loginError.hidden = true;

    const email = (document.getElementById('adm-email') as HTMLInputElement | null)?.value || '';
    const password =
      (document.getElementById('adm-password') as HTMLInputElement | null)?.value || '';

    try {
      const res = await apiJson<{ csrf_token: string }>('/api/admin/login', 'POST', {
        email,
        password,
      });
      csrfToken = res.csrf_token;
      document.body.dataset.csrf = res.csrf_token;
      if (loginView) loginView.hidden = true;
      if (appView) appView.hidden = false;
      if (logoutBtn) logoutBtn.hidden = false;
      await loadOverview();
    } catch (err) {
      if (loginError) {
        loginError.hidden = false;
        loginError.textContent = err instanceof Error ? err.message : 'Falha na autenticação.';
      }
    }
  });

  logoutBtn?.addEventListener('click', async () => {
    try {
      await apiJson('/api/admin/logout', 'POST', {});
      window.location.reload();
    } catch {
      window.location.reload();
    }
  });

  if (document.body.dataset.authenticated === 'true') {
    void loadOverview();
  }
});
