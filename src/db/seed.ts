import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from '@node-rs/argon2';
import { count, eq } from 'drizzle-orm';
import { ENV } from '../config/env.js';
import { DEFAULT_CATEGORIES_SEED, DEFAULT_SERVICES_SEED } from '../shared/constants.js';
import { db } from './index.js';
import { runMigrations } from './migrate.js';
import {
  adminUsers,
  beforeAfterItems,
  categories,
  companySettings,
  galleryItems,
  services,
} from './schema.js';

const __filename = fileURLToPath(import.meta.url);

export function createProceduralPlateSvgDataUri(mode: 'before' | 'after', label: string): string {
  const safeLabel = label.replace(/[<>&"']/g, '');
  const svg =
    mode === 'before'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141416"/>
      <stop offset="50%" stop-color="#23201e"/>
      <stop offset="100%" stop-color="#0b0b0c"/>
    </linearGradient>
    <radialGradient id="rust" cx="48%" cy="48%" r="50%">
      <stop offset="0%" stop-color="#78350f" stop-opacity="0.52"/>
      <stop offset="65%" stop-color="#3f3f46" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#141416" stop-opacity="0.96"/>
    </radialGradient>
    <linearGradient id="dullMetal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#57534e"/>
      <stop offset="45%" stop-color="#78350f"/>
      <stop offset="100%" stop-color="#3f3f46"/>
    </linearGradient>
  </defs>
  <rect width="960" height="600" fill="url(#bg)"/>
  <rect width="960" height="600" fill="url(#rust)"/>
  <g transform="translate(480 280)">
    <circle r="154" fill="#1f1d1b" stroke="url(#dullMetal)" stroke-width="26"/>
    <circle r="112" fill="none" stroke="#78350f" stroke-width="6" stroke-dasharray="18 11"/>
    <circle r="68" fill="#141416" stroke="#52525b" stroke-width="18"/>
    <path d="M-128 -45 L-52 -18 M48 -95 L112 -55 M-95 85 L-20 42 M62 72 L124 98" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <circle cx="-62" cy="-58" r="14" fill="#78350f" opacity="0.65"/>
    <circle cx="74" cy="44" r="19" fill="#78350f" opacity="0.55"/>
    <circle cx="-35" cy="78" r="11" fill="#451a03" opacity="0.7"/>
  </g>
  <text x="480" y="510" text-anchor="middle" fill="#a1a1aa" font-family="Poppins, Arial, sans-serif" font-size="21" font-weight="700" letter-spacing="2">${safeLabel} — ANTES (OXIDADO / DESGASTADO)</text>
  <text x="480" y="542" text-anchor="middle" fill="#71717a" font-family="Poppins, Arial, sans-serif" font-size="13" font-weight="500" letter-spacing="1.5">IMAGEM ILUSTRATIVA PROVISÓRIA • TROCA DIRETA NO PAINEL</text>
</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600">
  <defs>
    <linearGradient id="bgAfter" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090d16"/>
      <stop offset="55%" stop-color="#111827"/>
      <stop offset="100%" stop-color="#082f49"/>
    </linearGradient>
    <linearGradient id="chromeRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="22%" stop-color="#d4d4d8"/>
      <stop offset="48%" stop-color="#ffffff"/>
      <stop offset="72%" stop-color="#71717a"/>
      <stop offset="100%" stop-color="#f4f4f5"/>
    </linearGradient>
    <linearGradient id="cyanGlow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <rect width="960" height="600" fill="url(#bgAfter)"/>
  <circle cx="480" cy="280" r="215" fill="#06b6d4" fill-opacity="0.1"/>
  <g transform="translate(480 280)">
    <circle r="154" fill="#0f172a" stroke="url(#chromeRim)" stroke-width="26"/>
    <circle r="154" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.85"/>
    <circle r="112" fill="none" stroke="url(#cyanGlow)" stroke-width="4"/>
    <circle r="68" fill="#090d16" stroke="url(#chromeRim)" stroke-width="18"/>
    <path d="M-112 -112 L112 112" stroke="#ffffff" stroke-width="3" opacity="0.28"/>
    <path d="M-95 -125 C-35 -162, 45 -162, 102 -120" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.88"/>
  </g>
  <text x="480" y="510" text-anchor="middle" fill="#f8fafc" font-family="Poppins, Arial, sans-serif" font-size="21" font-weight="700" letter-spacing="2">${safeLabel} — PADRÃO CROMOFORTE</text>
  <text x="480" y="542" text-anchor="middle" fill="#38bdf8" font-family="Poppins, Arial, sans-serif" font-size="13" font-weight="500" letter-spacing="1.5">ACABAMENTO ESPELHADO • SALVADOR - BA</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function runSeed(): Promise<void> {
  await runMigrations();
  const now = new Date().toISOString();

  // 0. Configuracao Institucional Oficial (singleton id = 1, sem inventar dados falsos)
  const [existingSettings] = await db
    .select({ id: companySettings.id })
    .from(companySettings)
    .where(eq(companySettings.id, 1))
    .limit(1);

  if (!existingSettings) {
    await db.insert(companySettings).values({
      id: 1,
      whatsappE164: ENV.COMPANY_WHATSAPP_E164.replace(/\D+/g, '') || '5571991022674',
      phoneDisplay: ENV.COMPANY_PHONE_DISPLAY || '(71) 9 9102-2674',
      cityRegion: ENV.COMPANY_CITY_REGION || 'Salvador - BA',
      acceptsNationalShipping: true,
      email: ENV.COMPANY_EMAIL,
      address: ENV.COMPANY_ADDRESS,
      businessHours: ENV.COMPANY_BUSINESS_HOURS,
      aboutHistory: '',
      yearsExperienceLabel: '',
      googleReviewsUrl: '',
      googleRatingLabel: '',
      logoUrl: ENV.PUBLIC_LOGO_IMAGE_PATH,
      updatedAt: now,
    });
  }

  // 1. Servicos Oficiais
  for (const srv of DEFAULT_SERVICES_SEED) {
    const existing = await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.slug, srv.slug))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(services).values({
        slug: srv.slug,
        title: srv.title,
        description: srv.description,
        iconName: srv.iconName,
        isFeatured: srv.isFeatured,
        isActive: true,
        sortOrder: srv.sortOrder,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // 2. Categorias da Galeria
  for (const cat of DEFAULT_CATEGORIES_SEED) {
    const existing = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, cat.slug))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(categories).values({
        slug: cat.slug,
        name: cat.name,
        isActive: true,
        sortOrder: cat.sortOrder,
        createdAt: now,
      });
    }
  }

  // 3. Galeria Inicial Provisoria (apenas se tabela estiver vazia)
  const [galleryCountRow] = await db.select({ total: count() }).from(galleryItems);
  if ((galleryCountRow?.total ?? 0) === 0) {
    const allCats = await db.select().from(categories);
    const allServices = await db.select().from(services);
    const catBySlug = new Map(allCats.map((c) => [c.slug, c.id]));
    const srvBySlug = new Map(allServices.map((s) => [s.slug, s.id]));

    const demoGallery = [
      {
        catSlug: 'industrial',
        srvSlug: 'cromagem-dura',
        title: 'Hastes Hidráulicas Retificadas',
        description:
          'Revestimento em cromo duro com controle micrométrico de camada e alta resistência à abrasão.',
        imagePath: createProceduralPlateSvgDataUri('after', 'HASTE HIDRÁULICA'),
        sortOrder: 1,
      },
      {
        catSlug: 'carros',
        srvSlug: 'cromagem-decorativa',
        title: 'Para-choque e Frisos Clássicos',
        description:
          'Acabamento multicamada espelhado de alto brilho para restauração automotiva de padrão original.',
        imagePath: createProceduralPlateSvgDataUri('after', 'PARA-CHOQUE CLÁSSICO'),
        sortOrder: 2,
      },
      {
        catSlug: 'motocicletas',
        srvSlug: 'cromagem-decorativa',
        title: 'Escapamento e Tampas de Motor',
        description:
          'Polimento técnico e banho galvânico uniforme em aço e alumínio resistente a ciclos térmicos.',
        imagePath: createProceduralPlateSvgDataUri('after', 'ESCAPAMENTO MOTO'),
        sortOrder: 3,
      },
      {
        catSlug: 'rodas',
        srvSlug: 'tratamentos-especiais',
        title: 'Aros, Calotas e Cubos em Liga',
        description:
          'Pré-tratamento químico especializado e espelhamento metálico uniforme em geometrias complexas.',
        imagePath: createProceduralPlateSvgDataUri('after', 'RODA E CUBO'),
        sortOrder: 4,
      },
      {
        catSlug: 'acessorios',
        srvSlug: 'tratamentos-especiais',
        title: 'Emblemas, Grades em ABS e Maçanetas Zamac',
        description:
          'Recuperação delicada de peças em zamac, latão e plástico ABS automotivo íntegro.',
        imagePath: createProceduralPlateSvgDataUri('after', 'ZAMAC E ABS'),
        sortOrder: 5,
      },
      {
        catSlug: 'pecas-personalizadas',
        srvSlug: 'cromagem-industrial',
        title: 'Flanges, Eixos e Peças Sob Medida',
        description:
          'Proteção anticorrosiva sob especificação técnica para manutenção fabril e projetos especiais.',
        imagePath: createProceduralPlateSvgDataUri('after', 'COMPONENTE TÉCNICO'),
        sortOrder: 6,
      },
    ];

    for (const item of demoGallery) {
      const categoryId = catBySlug.get(item.catSlug) ?? allCats[0]?.id;
      if (!categoryId) continue;
      await db.insert(galleryItems).values({
        categoryId,
        serviceId: srvBySlug.get(item.srvSlug) ?? null,
        title: item.title,
        description: item.description,
        imagePath: item.imagePath,
        altText: `${item.title} — Cromoforte`,
        isActive: true,
        sortOrder: item.sortOrder,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // 4. Comparador Antes e Depois Inicial (apenas se tabela estiver vazia)
  const [baCountRow] = await db.select({ total: count() }).from(beforeAfterItems);
  if ((baCountRow?.total ?? 0) === 0) {
    const demoComparisons = [
      {
        title: 'Para-choque e Cubo Automotivo Clássico',
        categoryLabel: 'Restauração Automotiva',
        description:
          'Remoção integral de ferrugem, nivelamento metalúrgico sem ondulações e banho cromado espelhado.',
        labelSvg: 'PEÇA CLÁSSICA',
        sortOrder: 1,
      },
      {
        title: 'Haste e Êmbolo de Cilindro Hidráulico',
        categoryLabel: 'Cromo Duro Industrial',
        description:
          'Decapagem técnica, recuperação dimensional e deposição eletrolítica de alta dureza superficial.',
        labelSvg: 'CILINDRO HIDRÁULICO',
        sortOrder: 2,
      },
      {
        title: 'Tampa Lateral e Coletor de Motocicleta',
        categoryLabel: 'Motocicletas & Ligas',
        description:
          'Preparação química específica para ligas metálicas, polimento espelhado e proteção contra maresia.',
        labelSvg: 'PEÇA MOTOCICLETA',
        sortOrder: 3,
      },
    ];

    for (const comp of demoComparisons) {
      await db.insert(beforeAfterItems).values({
        title: comp.title,
        categoryLabel: comp.categoryLabel,
        description: comp.description,
        beforeImagePath: createProceduralPlateSvgDataUri('before', comp.labelSvg),
        afterImagePath: createProceduralPlateSvgDataUri('after', comp.labelSvg),
        isActive: true,
        sortOrder: comp.sortOrder,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // 5. Usuario Administrador Inicial (apenas quando configurado via .env)
  if (ENV.ADMIN_SEED_EMAIL.length > 0 && ENV.ADMIN_SEED_PASSWORD.length >= 8) {
    const normalizedEmail = ENV.ADMIN_SEED_EMAIL.toLowerCase();
    const existingAdmin = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(eq(adminUsers.email, normalizedEmail))
      .limit(1);

    if (existingAdmin.length === 0) {
      const passwordHash = await hash(ENV.ADMIN_SEED_PASSWORD, {
        memoryCost: 19456,
        timeCost: 2,
        outputLen: 32,
        parallelism: 1,
      });

      await db.insert(adminUsers).values({
        email: normalizedEmail,
        name: ENV.ADMIN_SEED_NAME || 'Administrador Cromoforte',
        passwordHash,
        isActive: true,
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      });
      console.info(`[Cromoforte SEED] Administrador inicial criado: ${normalizedEmail}`);
    }
  }
}

const isMain =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  runSeed()
    .then(() => {
      console.info('[Cromoforte SEED] Seed concluido com sucesso.');
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error('[Cromoforte SEED] Falha ao executar seed:', err);
      process.exit(1);
    });
}
