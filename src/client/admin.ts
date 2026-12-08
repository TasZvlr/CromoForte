import './styles/admin.css';
import { ORDER_STAGES, QUOTE_STATUSES } from '../shared/constants.js';
import type { AdminDashboardKpisDto } from '../shared/types.js';
import { refreshIcons } from './modules/icons.js';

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

interface AdminQuoteRow {
  id: number;
  trackingCode: string;
  customerName: string;
  customerEmail: string;
  customerPhoneDigits: string;
  vehicleType: string;
  partName: string;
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

interface OverviewPayload {
  success: boolean;
  kpis: AdminDashboardKpisDto;
  services: AdminServiceRow[];
  categories: AdminCategoryRow[];
  galleryItems: AdminGalleryRow[];
  beforeAfterItems: AdminBeforeAfterRow[];
  quotes: AdminQuoteRow[];
  orders: AdminOrderRow[];
}

function slugifyText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

document.addEventListener('DOMContentLoaded', () => {
  refreshIcons();

  let csrfToken = document.body.dataset.csrf || '';
  let activeTab = 'orders';
  let state: OverviewPayload | null = null;

  const loginView = document.getElementById('adm-login-view');
  const appView = document.getElementById('adm-app-view');
  const logoutBtn = document.getElementById('adm-logout-btn') as HTMLButtonElement | null;
  const loginForm = document.getElementById('adm-login-form') as HTMLFormElement | null;
  const loginError = document.getElementById('adm-login-error');
  const toastEl = document.getElementById('adm-toast');
  const contentEl = document.getElementById('adm-tab-content');
  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-adm-tab]'));

  function showToast(msg: string, isError = false): void {
    if (!toastEl) return;
    toastEl.hidden = false;
    toastEl.className = `adm-alert ${isError ? 'adm-alert--error' : 'adm-alert--success'}`;
    toastEl.textContent = msg;
    window.setTimeout(() => {
      toastEl.hidden = true;
    }, 4000);
  }

  async function apiJson<T>(url: string, method: string, body?: unknown): Promise<T> {
    const res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json()) as T & { message?: string };
    if (!res.ok) {
      throw new Error(json.message || `Erro HTTP ${res.status}`);
    }
    return json;
  }

  async function uploadPublicImage(file: File): Promise<string> {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-CSRF-Token': csrfToken },
      body: fd,
    });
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
  }

  async function loadOverview(): Promise<void> {
    try {
      const data = await apiJson<OverviewPayload>('/api/admin/overview', 'GET');
      state = data;
      updateKpis(data.kpis);
      renderCurrentTab();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar dados.', true);
    }
  }

  function renderOrdersTab(root: HTMLElement, data: OverviewPayload): void {
    if (data.orders.length === 0) {
      const p = document.createElement('p');
      p.className = 'adm-meta';
      p.textContent = 'Nenhum pedido registrado até o momento.';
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
      metaRight.textContent = `Cliente: ${order.customerName} | Serviço: ${order.serviceTitle}`;
      head.append(codeEl, metaRight);

      const controls = document.createElement('div');
      controls.className = 'adm-row-inline';

      const stageSelect = document.createElement('select');
      stageSelect.className = 'adm-select';
      stageSelect.style.maxWidth = '280px';
      for (const st of ORDER_STAGES) {
        const opt = document.createElement('option');
        opt.value = String(st.stage);
        opt.textContent = `${st.stage}. ${st.label}`;
        opt.selected = st.stage === order.currentStage;
        stageSelect.appendChild(opt);
      }

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'adm-input';
      noteInput.style.flex = '1';
      noteInput.placeholder = 'Nota pública visível no rastreio (opcional)';
      noteInput.value = order.publicNote || '';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'adm-btn adm-btn--primary';
      saveBtn.textContent = 'Atualizar Etapa';
      saveBtn.addEventListener('click', async () => {
        try {
          saveBtn.disabled = true;
          await apiJson(`/api/admin/orders/${order.id}/stage`, 'PATCH', {
            stage: Number(stageSelect.value),
            publicNote: noteInput.value.trim() || null,
          });
          showToast(`Pedido ${order.trackingCode} atualizado.`);
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao atualizar pedido.', true);
        } finally {
          saveBtn.disabled = false;
        }
      });

      controls.append(stageSelect, noteInput, saveBtn);
      card.append(head, controls);
      list.appendChild(card);
    }

    root.appendChild(list);
  }

  function renderQuotesTab(root: HTMLElement, data: OverviewPayload): void {
    if (data.quotes.length === 0) {
      const p = document.createElement('p');
      p.className = 'adm-meta';
      p.textContent = 'Nenhuma solicitação de orçamento recebida.';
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
      const statusSpan = document.createElement('span');
      statusSpan.className = 'adm-badge';
      statusSpan.textContent = q.status;
      head.append(title, statusSpan);

      const details = document.createElement('p');
      details.className = 'adm-meta';
      details.textContent = `${q.customerName} | ${q.customerEmail} | Tel: ${q.customerPhoneDigits} | Estado: ${q.partCondition}`;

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
      statusSel.className = 'adm-select';
      statusSel.style.maxWidth = '200px';
      for (const st of QUOTE_STATUSES) {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st;
        opt.selected = st === q.status;
        statusSel.appendChild(opt);
      }

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'adm-btn adm-btn--primary';
      applyBtn.textContent = 'Salvar Status / Avançar p/ Avaliação';
      applyBtn.addEventListener('click', async () => {
        try {
          await apiJson(`/api/admin/quotes/${q.id}/status`, 'PATCH', {
            status: statusSel.value,
          });
          showToast(`Orçamento ${q.trackingCode} atualizado.`);
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro.', true);
        }
      });

      actions.append(statusSel, applyBtn);
      card.appendChild(actions);
      list.appendChild(card);
    }

    root.appendChild(list);
  }

  function renderServicesTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Novo Serviço</h3>
      <div class="adm-field"><label>Título</label><input name="title" class="adm-input" required></div>
      <div class="adm-field"><label>Ícone Lucide (ex: cog, sparkles, wrench)</label><input name="iconName" class="adm-input" value="cog" required></div>
      <div class="adm-field"><label>Descrição</label><textarea name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label><input type="checkbox" name="isFeatured"> Destaque Industrial</label></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Adicionar Serviço</button>
    `;

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const title = String(fd.get('title') || '').trim();
      try {
        await apiJson('/api/admin/services', 'POST', {
          title,
          slug: slugifyText(title),
          iconName: String(fd.get('iconName') || 'cog').trim(),
          description: String(fd.get('description') || '').trim(),
          isFeatured: fd.get('isFeatured') === 'on',
          isActive: true,
          sortOrder: data.services.length + 1,
        });
        showToast('Serviço cadastrado.');
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao criar serviço.', true);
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
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        await apiJson(`/api/admin/services/${s.id}`, 'DELETE');
        showToast('Serviço removido.');
        await loadOverview();
      });
      head.append(strong, delBtn);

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

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Nova Categoria</h3>
      <div class="adm-field"><label>Nome da Categoria</label><input name="name" class="adm-input" required></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Criar Categoria</button>
    `;
    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const name = String(fd.get('name') || '').trim();
      try {
        await apiJson('/api/admin/categories', 'POST', {
          name,
          slug: slugifyText(name),
          isActive: true,
          sortOrder: data.categories.length + 1,
        });
        showToast('Categoria adicionada.');
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro.', true);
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
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        try {
          await apiJson(`/api/admin/categories/${c.id}`, 'DELETE');
          showToast('Categoria excluída.');
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro ao excluir.', true);
        }
      });
      head.append(strong, delBtn);
      item.appendChild(head);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
  }

  function renderGalleryTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    const catOpts = data.categories
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Novo Projeto na Galeria</h3>
      <div class="adm-field"><label>Categoria</label><select name="categoryId" class="adm-select" required>${catOpts}</select></div>
      <div class="adm-field"><label>Título da Peça</label><input name="title" class="adm-input" required></div>
      <div class="adm-field"><label>Descrição Técnica</label><textarea name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label>Upload de Imagem (JPEG/PNG/WebP)</label><input type="file" name="imageFile" accept="image/jpeg,image/png,image/webp" class="adm-input" required></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Publicar na Galeria</button>
    `;

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const file = fd.get('imageFile') as File | null;
      if (!file || file.size === 0) {
        showToast('Selecione uma imagem válida.', true);
        return;
      }
      try {
        const uploadedUrl = await uploadPublicImage(file);
        const title = String(fd.get('title') || '').trim();
        await apiJson('/api/admin/gallery', 'POST', {
          categoryId: Number(fd.get('categoryId')),
          serviceId: null,
          title,
          description: String(fd.get('description') || '').trim(),
          imagePath: uploadedUrl,
          altText: `${title} — CROMOFORTE`,
          isActive: true,
          sortOrder: data.galleryItems.length + 1,
        });
        showToast('Projeto adicionado à galeria.');
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao salvar.', true);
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
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        await apiJson(`/api/admin/gallery/${g.id}`, 'DELETE');
        showToast('Projeto removido da galeria.');
        await loadOverview();
      });
      head.append(strong, delBtn);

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

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Novo Comparativo Antes e Depois</h3>
      <div class="adm-field"><label>Título da Peça</label><input name="title" class="adm-input" required></div>
      <div class="adm-field"><label>Rótulo de Segmento</label><input name="categoryLabel" class="adm-input" placeholder="Ex: Restauração Automotiva" required></div>
      <div class="adm-field"><label>Descrição</label><textarea name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label>Foto ANTES (Opcional — usa SVG se vazio)</label><input type="file" name="beforeFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
      <div class="adm-field"><label>Foto DEPOIS (Opcional — usa SVG se vazio)</label><input type="file" name="afterFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Salvar Comparativo</button>
    `;

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      const beforeFile = fd.get('beforeFile') as File | null;
      const afterFile = fd.get('afterFile') as File | null;
      try {
        const beforeUrl =
          beforeFile && beforeFile.size > 0 ? await uploadPublicImage(beforeFile) : null;
        const afterUrl =
          afterFile && afterFile.size > 0 ? await uploadPublicImage(afterFile) : null;

        await apiJson('/api/admin/before-after', 'POST', {
          title: String(fd.get('title') || '').trim(),
          categoryLabel: String(fd.get('categoryLabel') || '').trim(),
          description: String(fd.get('description') || '').trim(),
          beforeImagePath: beforeUrl,
          afterImagePath: afterUrl,
          isActive: true,
          sortOrder: data.beforeAfterItems.length + 1,
        });
        showToast('Comparativo cadastrado.');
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
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'adm-btn adm-btn--danger';
      delBtn.textContent = 'Excluir';
      delBtn.addEventListener('click', async () => {
        await apiJson(`/api/admin/before-after/${ba.id}`, 'DELETE');
        showToast('Comparativo removido.');
        await loadOverview();
      });
      head.append(strong, delBtn);

      const desc = document.createElement('p');
      desc.className = 'adm-meta';
      desc.textContent = ba.description;
      item.append(head, desc);
      list.appendChild(item);
    }

    grid.append(formCard, list);
    root.appendChild(grid);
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

    refreshIcons();
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.admTab || 'orders';
      tabBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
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
