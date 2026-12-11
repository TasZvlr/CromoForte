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
import { refreshIcons } from './modules/icons.js';
import { optimizeImageForUpload } from './modules/quoteSimulator.js';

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
  refreshIcons();

  let csrfToken = document.body.dataset.csrf || '';
  let activeTab = 'orders';
  let state: OverviewPayload | null = null;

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
    toastEl.hidden = false;
    toastEl.className = `adm-alert ${isError ? 'adm-alert--error' : 'adm-alert--success'}`;
    toastEl.textContent = msg;
    window.setTimeout(() => {
      toastEl.hidden = true;
    }, 4200);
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

  async function uploadPublicImage(rawFile: File): Promise<string> {
    const optimized = await optimizeImageForUpload(rawFile);
    const fd = new FormData();
    fd.append('file', optimized);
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

    if (ephemeralWarnEl) {
      ephemeralWarnEl.hidden = !kpis.isEphemeralDb;
    }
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
      metaRight.textContent = `Cliente: ${order.customerName} | Tel: ${order.customerPhoneDigits} | Serviço: ${order.serviceTitle}`;
      head.append(codeEl, metaRight);

      const controls = document.createElement('div');
      controls.className = 'adm-row-inline';

      const stageSelect = document.createElement('select');
      stageSelect.className = 'adm-select';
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
      noteInput.className = 'adm-input';
      noteInput.style.flex = '1';
      noteInput.style.minWidth = '220px';
      noteInput.placeholder = 'Nota pública visível ao cliente (opcional)';
      noteInput.value = order.publicNote || '';

      const internalInput = document.createElement('input');
      internalInput.type = 'text';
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
      details.textContent = `${q.customerName}${b2bChunk}${cityChunk} | Tel: ${q.customerPhoneDigits} | ${q.customerEmail} | Material: ${matLabel} | Estado: ${condLabel}`;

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
          await apiJson(`/api/admin/quotes/${q.id}/status`, 'PATCH', {
            status: statusSel.value,
          });
          showToast(`Orçamento ${q.trackingCode} atualizado.`);
          await loadOverview();
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Erro.', true);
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
  }

  function renderServicesTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Novo Serviço</h3>
      <div class="adm-field"><label>Título</label><input name="title" class="adm-input" required></div>
      <div class="adm-field"><label>Ícone Lucide (ex: cog, sparkles, wrench, shield-check)</label><input name="iconName" class="adm-input" value="cog" required></div>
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
    formCard.innerHTML = `
      <h3 style="margin-bottom:1rem">Novo Projeto na Galeria</h3>
      <div class="adm-field"><label>Categoria</label><select name="categoryId" class="adm-select" required></select></div>
      <div class="adm-field"><label>Serviço Vinculado (pré-seleciona no botão "Orçar peça parecida")</label><select name="serviceId" class="adm-select"></select></div>
      <div class="adm-field"><label>Título da Peça</label><input name="title" class="adm-input" required></div>
      <div class="adm-field"><label>Descrição Técnica</label><textarea name="description" class="adm-textarea" required></textarea></div>
      <div class="adm-field"><label>Upload de Foto Real (JPEG/PNG/WebP)</label><input type="file" name="imageFile" accept="image/jpeg,image/png,image/webp" class="adm-input" required></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Publicar na Galeria</button>
    `;

    const categorySelect = formCard.querySelector<HTMLSelectElement>('select[name="categoryId"]');
    if (categorySelect) {
      for (const c of data.categories) {
        const opt = document.createElement('option');
        opt.value = String(c.id);
        opt.textContent = c.name;
        categorySelect.appendChild(opt);
      }
    }

    const serviceSelect = formCard.querySelector<HTMLSelectElement>('select[name="serviceId"]');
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
        const rawSrvId = String(fd.get('serviceId') || '').trim();
        await apiJson('/api/admin/gallery', 'POST', {
          categoryId: Number(fd.get('categoryId')),
          serviceId: rawSrvId ? Number(rawSrvId) : null,
          title,
          description: String(fd.get('description') || '').trim(),
          imagePath: uploadedUrl,
          altText: `${title} — Cromoforte`,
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
      <div class="adm-field"><label>Foto ANTES (Opcional — usa ilustração provisória se vazio)</label><input type="file" name="beforeFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
      <div class="adm-field"><label>Foto DEPOIS (Opcional — usa ilustração provisória se vazio)</label><input type="file" name="afterFile" accept="image/jpeg,image/png,image/webp" class="adm-input"></div>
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

  function renderTestimonialsTab(root: HTMLElement, data: OverviewPayload): void {
    const grid = document.createElement('div');
    grid.className = 'adm-grid-2';

    const formCard = document.createElement('form');
    formCard.className = 'adm-card';
    formCard.innerHTML = `
      <h3 style="margin-bottom:0.5rem">Cadastrar Depoimento Real</h3>
      <p class="adm-meta" style="margin-bottom:1rem">A seção pública de avaliações só aparece no site quando houver depoimentos reais cadastrados ou link oficial do Google.</p>
      <div class="adm-field"><label>Nome do Cliente ou Empresa</label><input name="customerName" class="adm-input" placeholder="Ex: Carlos Mendes / Oficina Clássicos BA" required></div>
      <div class="adm-field"><label>Cidade ou Perfil (Opcional)</label><input name="customerRoleOrCity" class="adm-input" placeholder="Ex: Salvador - BA"></div>
      <div class="adm-field"><label>Peça ou Veículo Atendido</label><input name="partOrVehicle" class="adm-input" placeholder="Ex: Para-choques Opala 1978" required></div>
      <div class="adm-field"><label>Serviço Executado (Opcional)</label><input name="serviceTitle" class="adm-input" placeholder="Ex: Cromagem Decorativa"></div>
      <div class="adm-field"><label>Nota (1 a 5 estrelas)</label><select name="rating" class="adm-select"><option value="5" selected>5 Estrelas</option><option value="4">4 Estrelas</option><option value="3">3 Estrelas</option></select></div>
      <div class="adm-field"><label>Relato do Cliente</label><textarea name="quoteText" class="adm-textarea" required></textarea></div>
      <button type="submit" class="adm-btn adm-btn--primary adm-btn--full">Publicar Depoimento</button>
    `;

    formCard.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(formCard);
      try {
        await apiJson('/api/admin/testimonials', 'POST', {
          customerName: String(fd.get('customerName') || '').trim(),
          customerRoleOrCity: String(fd.get('customerRoleOrCity') || '').trim(),
          partOrVehicle: String(fd.get('partOrVehicle') || '').trim(),
          serviceTitle: String(fd.get('serviceTitle') || '').trim(),
          rating: Number(fd.get('rating') || 5),
          quoteText: String(fd.get('quoteText') || '').trim(),
          isActive: true,
          sortOrder: data.testimonials.length + 1,
        });
        showToast('Depoimento publicado com sucesso.');
        await loadOverview();
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erro ao publicar depoimento.', true);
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
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'adm-btn adm-btn--danger';
        delBtn.textContent = 'Excluir';
        delBtn.addEventListener('click', async () => {
          await apiJson(`/api/admin/testimonials/${t.id}`, 'DELETE');
          showToast('Depoimento removido.');
          await loadOverview();
        });
        head.append(strong, delBtn);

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
        <label>Logo Oficial da Cromoforte (envie PNG/WebP/JPEG ou deixe vazio para usar a marca vetorial provisória)</label>
        <div id="adm-logo-preview-box" class="adm-logo-preview"></div>
        <div class="adm-row-inline">
          <input type="file" id="adm-logo-file" accept="image/jpeg,image/png,image/webp" class="adm-input" style="max-width:340px">
          <input type="text" name="logoUrl" id="adm-logo-url" class="adm-input" style="flex:1" placeholder="URL da logo (preenchido automaticamente no upload)">
          <button type="button" id="adm-logo-clear" class="adm-btn adm-btn--ghost">Usar Marca Provisória</button>
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label>WhatsApp Oficial com DDI + DDD (apenas números)</label>
          <input name="whatsappE164" class="adm-input" required>
        </div>
        <div class="adm-field">
          <label>Telefone / WhatsApp para Exibição</label>
          <input name="phoneDisplay" class="adm-input" required>
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label>Cidade / Região Base</label>
          <input name="cityRegion" class="adm-input" required>
        </div>
        <div class="adm-field">
          <label>E-mail Corporativo (deixe vazio até definir)</label>
          <input type="email" name="email" class="adm-input" placeholder="contato@cromoforte.com.br">
        </div>
      </div>

      <div class="adm-field">
        <label><input type="checkbox" name="acceptsNationalShipping"> Exibir selo de recebimento nacional via Correios e Transportadoras</label>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label>Endereço Físico Completo (deixe vazio até definir)</label>
          <input name="address" class="adm-input" placeholder="Rua, número, bairro — Salvador - BA">
        </div>
        <div class="adm-field">
          <label>Horário de Funcionamento (deixe vazio até definir)</label>
          <input name="businessHours" class="adm-input" placeholder="Ex: Seg a Sex, 08h às 17h30">
        </div>
      </div>

      <div class="adm-field-grid">
        <div class="adm-field">
          <label>Selo de Experiência / Trajetória (Opcional — ex: "12 Anos")</label>
          <input name="yearsExperienceLabel" class="adm-input" placeholder="Deixe vazio para não exibir número">
        </div>
        <div class="adm-field">
          <label>Rótulo de Nota no Google (Opcional — ex: "4.9 ★ no Google Maps")</label>
          <input name="googleRatingLabel" class="adm-input">
        </div>
      </div>

      <div class="adm-field">
        <label>Link Oficial do Perfil no Google Maps / Google Empresas (Opcional)</label>
        <input name="googleReviewsUrl" class="adm-input" placeholder="https://g.page/...">
      </div>

      <div class="adm-field">
        <label>História / Apresentação Institucional (deixe vazio para manter o texto técnico padrão)</label>
        <textarea name="aboutHistory" class="adm-textarea" rows="4"></textarea>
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
      } else {
        const span = document.createElement('span');
        span.className = 'adm-meta';
        span.textContent = currentUrl
          ? 'URL de logo inválida (use /media/, /images/ ou https://)'
          : 'Usando marca vetorial provisória Cromoforte';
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
