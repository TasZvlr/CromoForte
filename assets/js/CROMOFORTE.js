"use strict";
/**
 * CROMOFORTE - Interatividade, UX e Integracao com API de Orcamentos (TypeScript)
 */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Inicializacao segura do Lucide Icons
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
    }
    const header = document.getElementById('cabecalho');
    const nav = document.getElementById('nav-principal');
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = Array.from(document.querySelectorAll('#nav-principal .nav-link'));
    // 2. Menu Mobile Acessivel
    function setMenuOpen(isOpen) {
        if (!nav || !menuToggle)
            return;
        nav.classList.toggle('is-open', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        menuToggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
    }
    if (menuToggle && nav) {
        menuToggle.addEventListener('click', () => {
            const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
            setMenuOpen(!isCurrentlyOpen);
        });
        navLinks.forEach((link) => {
            link.addEventListener('click', () => setMenuOpen(false));
        });
        document.addEventListener('click', (event) => {
            const isOpen = nav.classList.contains('is-open');
            const target = event.target;
            if (!isOpen || !target)
                return;
            if (!nav.contains(target) && !menuToggle.contains(target)) {
                setMenuOpen(false);
            }
        });
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && nav.classList.contains('is-open')) {
                setMenuOpen(false);
                menuToggle.focus();
            }
        });
    }
    // 3. ScrollSpy Preciso + Header State
    const sectionIds = ['inicio', 'servicos', 'sobre', 'galeria', 'contato'];
    const sections = sectionIds
        .map((id) => document.getElementById(id))
        .filter((el) => el !== null);
    function updateScrollState() {
        const scrollY = window.scrollY || window.pageYOffset;
        if (header) {
            header.classList.toggle('is-scrolled', scrollY > 20);
        }
        const headerOffset = (header ? header.offsetHeight : 80) + 90;
        let activeId = 'inicio';
        for (const section of sections) {
            const top = section.offsetTop - headerOffset;
            if (scrollY >= top) {
                activeId = section.id;
            }
        }
        if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 24) {
            activeId = 'contato';
        }
        navLinks.forEach((link) => {
            const target = link.getAttribute('href');
            link.classList.toggle('active', target === `#${activeId}`);
        });
    }
    window.addEventListener('scroll', updateScrollState, { passive: true });
    updateScrollState();
    // 4. Pre-selecao de Servico a partir dos cards
    const serviceButtons = document.querySelectorAll('[data-select-service]');
    const servicoSelect = document.getElementById('servico');
    const formOrcamento = document.getElementById('form-orcamento');
    const contatoSection = document.getElementById('contato');
    serviceButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const serviceName = button.getAttribute('data-select-service') || '';
            if (contatoSection) {
                contatoSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            if (servicoSelect && serviceName) {
                const optionMatch = Array.from(servicoSelect.options).find((opt) => opt.value === serviceName);
                if (optionMatch) {
                    servicoSelect.value = serviceName;
                    servicoSelect.classList.remove('is-invalid');
                    servicoSelect.classList.add('is-highlighted');
                    window.setTimeout(() => {
                        servicoSelect.classList.remove('is-highlighted');
                    }, 1600);
                }
            }
            if (formOrcamento) {
                const focusableFields = ['nome', 'email', 'telefone', 'mensagem']
                    .map((id) => document.getElementById(id))
                    .filter((el) => el !== null);
                const firstEmpty = focusableFields.find((el) => el.value.trim() === '');
                window.setTimeout(() => {
                    (firstEmpty || servicoSelect)?.focus({ preventScroll: true });
                }, 450);
            }
        });
    });
    // 5. Contador Animado (#sobre)
    const counterElements = Array.from(document.querySelectorAll('[data-counter]'));
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function animateCounter(el) {
        if (el.dataset.animated === 'true')
            return;
        el.dataset.animated = 'true';
        const target = Number.parseInt(el.dataset.counter || '0', 10);
        const suffix = el.dataset.suffix || '';
        if (prefersReducedMotion || Number.isNaN(target)) {
            el.textContent = `${target}${suffix}`;
            return;
        }
        const duration = 1350;
        const startTime = performance.now();
        function step(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 4);
            const current = Math.round(target * eased);
            el.textContent = `${current}${suffix}`;
            if (progress < 1) {
                requestAnimationFrame(step);
            }
            else {
                el.textContent = `${target}${suffix}`;
            }
        }
        requestAnimationFrame(step);
    }
    if (counterElements.length > 0) {
        if ('IntersectionObserver' in window) {
            const counterObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        animateCounter(entry.target);
                        observer.unobserve(entry.target);
                    }
                });
            }, { threshold: 0.35 });
            counterElements.forEach((el) => counterObserver.observe(el));
        }
        else {
            counterElements.forEach((el) => animateCounter(el));
        }
    }
    // 6. Modal Lightbox Completo (#galeria)
    const galleryCards = Array.from(document.querySelectorAll('.gallery-card'));
    const lightboxModal = document.getElementById('lightbox-modal');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxCategory = document.getElementById('lightbox-category');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxDesc = document.getElementById('lightbox-desc');
    const lightboxCounter = document.getElementById('lightbox-counter');
    const lightboxClose = document.getElementById('lightbox-close');
    const lightboxPrev = document.getElementById('lightbox-prev');
    const lightboxNext = document.getElementById('lightbox-next');
    let currentGalleryIndex = 0;
    let lastFocusedTrigger = null;
    function renderLightboxItem(index) {
        if (!galleryCards.length || !lightboxImg)
            return;
        const total = galleryCards.length;
        currentGalleryIndex = ((index % total) + total) % total;
        const card = galleryCards[currentGalleryIndex];
        if (!card)
            return;
        const cardImg = card.querySelector('img');
        const fallbackSrc = card.dataset.fallback || '';
        const imgSrc = (cardImg && cardImg.currentSrc) ||
            (cardImg && cardImg.src) ||
            card.dataset.image ||
            fallbackSrc;
        lightboxImg.onerror = () => {
            lightboxImg.onerror = null;
            if (fallbackSrc) {
                lightboxImg.src = fallbackSrc;
            }
        };
        lightboxImg.src = imgSrc;
        lightboxImg.alt = card.dataset.title || 'Projeto CROMOFORTE';
        if (lightboxCategory)
            lightboxCategory.textContent = card.dataset.category || '';
        if (lightboxTitle)
            lightboxTitle.textContent = card.dataset.title || '';
        if (lightboxDesc)
            lightboxDesc.textContent = card.dataset.description || '';
        if (lightboxCounter)
            lightboxCounter.textContent = `${currentGalleryIndex + 1} / ${total}`;
    }
    function openLightbox(index, triggerEl) {
        if (!lightboxModal)
            return;
        lastFocusedTrigger = triggerEl;
        renderLightboxItem(index);
        lightboxModal.classList.add('is-open');
        lightboxModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
        lightboxClose?.focus();
    }
    function closeLightbox() {
        if (!lightboxModal || !lightboxModal.classList.contains('is-open'))
            return;
        lightboxModal.classList.remove('is-open');
        lightboxModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');
        lastFocusedTrigger?.focus();
    }
    if (galleryCards.length > 0 && lightboxModal) {
        galleryCards.forEach((card, idx) => {
            card.addEventListener('click', () => openLightbox(idx, card));
        });
        lightboxClose?.addEventListener('click', closeLightbox);
        lightboxPrev?.addEventListener('click', () => renderLightboxItem(currentGalleryIndex - 1));
        lightboxNext?.addEventListener('click', () => renderLightboxItem(currentGalleryIndex + 1));
        lightboxModal.addEventListener('click', (event) => {
            if (event.target === lightboxModal) {
                closeLightbox();
            }
        });
        document.addEventListener('keydown', (event) => {
            if (!lightboxModal.classList.contains('is-open'))
                return;
            if (event.key === 'Escape') {
                closeLightbox();
            }
            else if (event.key === 'ArrowRight') {
                renderLightboxItem(currentGalleryIndex + 1);
            }
            else if (event.key === 'ArrowLeft') {
                renderLightboxItem(currentGalleryIndex - 1);
            }
        });
    }
    // 7. Mascara de Telefone + Submissao Fetch AJAX (#form-orcamento)
    const telefoneInput = document.getElementById('telefone');
    const formFeedback = document.getElementById('form-feedback');
    const submitButton = document.getElementById('btn-enviar-orcamento');
    const submitLabel = document.getElementById('btn-enviar-texto');
    function formatPhoneBR(value) {
        const digits = value.replace(/\D/g, '').slice(0, 11);
        if (digits.length === 0)
            return '';
        if (digits.length <= 2)
            return `(${digits}`;
        if (digits.length <= 6)
            return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
        if (digits.length <= 10) {
            return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
        }
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
    }
    telefoneInput?.addEventListener('input', () => {
        telefoneInput.value = formatPhoneBR(telefoneInput.value);
    });
    function showFeedback(type, message, whatsappUrl = '') {
        if (!formFeedback)
            return;
        formFeedback.className = `form-feedback is-visible form-feedback--${type}`;
        formFeedback.textContent = '';
        const textNode = document.createElement('p');
        textNode.textContent = message;
        formFeedback.appendChild(textNode);
        if (type === 'success' && whatsappUrl) {
            const waLink = document.createElement('a');
            waLink.href = whatsappUrl;
            waLink.target = '_blank';
            waLink.rel = 'noopener noreferrer';
            waLink.textContent = 'Agilizar atendimento agora pelo WhatsApp';
            formFeedback.appendChild(waLink);
        }
    }
    function clearFeedback() {
        if (!formFeedback)
            return;
        formFeedback.className = 'form-feedback';
        formFeedback.textContent = '';
    }
    function setLoadingState(isLoading) {
        if (!submitButton || !submitLabel)
            return;
        submitButton.disabled = isLoading;
        submitButton.classList.toggle('is-loading', isLoading);
        submitLabel.textContent = isLoading ? 'Enviando...' : 'Enviar Mensagem';
    }
    if (formOrcamento) {
        const csrfInput = formOrcamento.querySelector('input[name="csrf_token"]');
        const hpInput = formOrcamento.querySelector('input[name="website_hp"]');
        async function ensureCsrfToken() {
            if (csrfInput && csrfInput.value.trim() !== '') {
                return csrfInput.value.trim();
            }
            try {
                const res = await fetch('./api/csrf', {
                    method: 'GET',
                    credentials: 'same-origin',
                    headers: { 'X-Requested-With': 'XMLHttpRequest' },
                });
                if (res.ok) {
                    const payload = (await res.json());
                    if (payload.csrf_token && csrfInput) {
                        csrfInput.value = payload.csrf_token;
                        return payload.csrf_token;
                    }
                }
            }
            catch {
                // Ignora erro silenciosamente e valida no submit
            }
            return csrfInput?.value.trim() || '';
        }
        if (csrfInput && csrfInput.value.trim() === '') {
            void ensureCsrfToken();
        }
        const fields = {
            nome: document.getElementById('nome'),
            email: document.getElementById('email'),
            telefone: telefoneInput,
            servico: servicoSelect,
            mensagem: document.getElementById('mensagem'),
        };
        Object.values(fields).forEach((field) => {
            if (!field)
                return;
            field.addEventListener('input', () => field.classList.remove('is-invalid'));
            field.addEventListener('change', () => field.classList.remove('is-invalid'));
        });
        formOrcamento.addEventListener('submit', async (event) => {
            event.preventDefault();
            clearFeedback();
            const errors = [];
            const nomeVal = (fields.nome?.value || '').trim();
            const emailVal = (fields.email?.value || '').trim();
            const telefoneDigits = (fields.telefone?.value || '').replace(/\D/g, '');
            const servicoVal = (fields.servico?.value || '').trim();
            const mensagemVal = (fields.mensagem?.value || '').trim();
            if (nomeVal.length < 3) {
                fields.nome?.classList.add('is-invalid');
                errors.push('Informe seu nome completo (mínimo 3 caracteres).');
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
            if (!emailRegex.test(emailVal)) {
                fields.email?.classList.add('is-invalid');
                errors.push('Informe um endereço de e-mail válido.');
            }
            if (telefoneDigits.length < 10 || telefoneDigits.length > 11) {
                fields.telefone?.classList.add('is-invalid');
                errors.push('Informe um telefone com DDD (10 ou 11 dígitos).');
            }
            if (!servicoVal) {
                fields.servico?.classList.add('is-invalid');
                errors.push('Selecione o tipo de serviço desejado.');
            }
            if (mensagemVal.length < 10) {
                fields.mensagem?.classList.add('is-invalid');
                errors.push('Descreva sua necessidade com pelo menos 10 caracteres.');
            }
            if (errors.length > 0) {
                showFeedback('error', errors[0] ?? 'Verifique os campos obrigatórios.');
                const firstInvalid = formOrcamento.querySelector('.is-invalid');
                firstInvalid?.focus();
                return;
            }
            setLoadingState(true);
            try {
                const csrfToken = await ensureCsrfToken();
                const response = await fetch(formOrcamento.getAttribute('action') || './api/enviar-orcamento', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: JSON.stringify({
                        csrf_token: csrfToken,
                        website_hp: hpInput?.value || '',
                        nome: nomeVal,
                        email: emailVal,
                        telefone: fields.telefone?.value || '',
                        servico: servicoVal,
                        mensagem: mensagemVal,
                    }),
                });
                let data = null;
                try {
                    data = (await response.json());
                }
                catch {
                    data = null;
                }
                if (response.ok && data && data.success) {
                    showFeedback('success', data.message ||
                        'Solicitação enviada com sucesso! Nossa equipe técnica retornará em breve.', data.whatsapp_url || '');
                    formOrcamento.reset();
                    if (csrfInput)
                        csrfInput.value = csrfToken;
                }
                else {
                    const errorMessage = (data && Array.isArray(data.errors) && data.errors[0]) ||
                        (data && data.message) ||
                        'Não foi possível enviar sua solicitação no momento. Tente novamente ou fale pelo WhatsApp.';
                    showFeedback('error', errorMessage);
                }
            }
            catch {
                showFeedback('error', 'Falha de conexão ao enviar o formulário. Verifique sua internet ou utilize nosso WhatsApp.');
            }
            finally {
                setLoadingState(false);
            }
        });
    }
});
