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
      <stop offset="0%" stop-color="#1c1917"/>
      <stop offset="50%" stop-color="#292524"/>
      <stop offset="100%" stop-color="#0c0a09"/>
    </linearGradient>
    <radialGradient id="rust" cx="48%" cy="48%" r="50%">
      <stop offset="0%" stop-color="#78350f" stop-opacity="0.55"/>
      <stop offset="65%" stop-color="#44403c" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#1c1917" stop-opacity="0.95"/>
    </radialGradient>
    <linearGradient id="dullMetal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#57534e"/>
      <stop offset="45%" stop-color="#78350f"/>
      <stop offset="100%" stop-color="#44403c"/>
    </linearGradient>
  </defs>
  <rect width="960" height="600" fill="url(#bg)"/>
  <rect width="960" height="600" fill="url(#rust)"/>
  <g transform="translate(480 285)">
    <circle r="155" fill="#292524" stroke="url(#dullMetal)" stroke-width="26"/>
    <circle r="112" fill="none" stroke="#78350f" stroke-width="6" stroke-dasharray="18 11"/>
    <circle r="68" fill="#1c1917" stroke="#57534e" stroke-width="18"/>
    <path d="M-128 -45 L-52 -18 M48 -95 L112 -55 M-95 85 L-20 42 M62 72 L124 98" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <circle cx="-62" cy="-58" r="14" fill="#78350f" opacity="0.65"/>
    <circle cx="74" cy="44" r="19" fill="#78350f" opacity="0.55"/>
    <circle cx="-35" cy="78" r="11" fill="#451a03" opacity="0.7"/>
  </g>
  <text x="480" y="510" text-anchor="middle" fill="#a8a29e" font-family="Poppins, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2">${safeLabel} — ANTES (OXIDADO / DESGASTADO)</text>
</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600">
  <defs>
    <linearGradient id="bgAfter" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1121"/>
      <stop offset="55%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#082f49"/>
    </linearGradient>
    <linearGradient id="chromeRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="25%" stop-color="#cbd5e1"/>
      <stop offset="50%" stop-color="#f8fafc"/>
      <stop offset="75%" stop-color="#64748b"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <linearGradient id="cyanGlow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#0ea5e9"/>
    </linearGradient>
  </defs>
  <rect width="960" height="600" fill="url(#bgAfter)"/>
  <circle cx="480" cy="285" r="215" fill="#0ea5e9" fill-opacity="0.09"/>
  <g transform="translate(480 285)">
    <circle r="155" fill="#0f172a" stroke="url(#chromeRim)" stroke-width="26"/>
    <circle r="155" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.8"/>
    <circle r="112" fill="none" stroke="url(#cyanGlow)" stroke-width="4"/>
    <circle r="68" fill="#0b1121" stroke="url(#chromeRim)" stroke-width="18"/>
    <path d="M-112 -112 L112 112" stroke="#ffffff" stroke-width="3" opacity="0.28"/>
    <path d="M-95 -125 C-35 -162, 45 -162, 102 -120" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
  </g>
  <text x="480" y="510" text-anchor="middle" fill="#f8fafc" font-family="Poppins, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2">${safeLabel} — DEPOIS (PADRÃO CROMOFORTE)</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function runSeed(): Promise<void> {
  await runMigrations();
  const now = new Date().toISOString();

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

  // 3. Galeria Inicial (apenas se tabela estiver vazia)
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
          'Revestimento em cromo duro com controle micrométrico de camada e resistência extrema à abrasão.',
        imagePath: createProceduralPlateSvgDataUri('after', 'HASTE HIDRÁULICA'),
        sortOrder: 1,
      },
      {
        catSlug: 'carros',
        srvSlug: 'cromagem-decorativa',
        title: 'Para-choque e Frisos Clássicos',
        description:
          'Acabamento triplo espelhado de alto brilho para restauração automotiva de padrão original.',
        imagePath: createProceduralPlateSvgDataUri('after', 'PARA-CHOQUE CLÁSSICO'),
        sortOrder: 2,
      },
      {
        catSlug: 'motocicletas',
        srvSlug: 'cromagem-decorativa',
        title: 'Conjunto de Escapamento Custom',
        description:
          'Polimento técnico e banho galvânico uniforme resistente a ciclos térmicos severos.',
        imagePath: createProceduralPlateSvgDataUri('after', 'ESCAPAMENTO MOTO'),
        sortOrder: 3,
      },
      {
        catSlug: 'rodas',
        srvSlug: 'tratamentos-especiais',
        title: 'Aros e Cubos Automotivos',
        description:
          'Preparação química profunda e espelhamento metálico uniforme em geometrias complexas.',
        imagePath: createProceduralPlateSvgDataUri('after', 'RODA E CUBO'),
        sortOrder: 4,
      },
      {
        catSlug: 'acessorios',
        srvSlug: 'recuperacao-de-pecas',
        title: 'Emblemas, Maçanetas e Grades',
        description:
          'Desoxidação controlada, nivelamento superficial e restauração do brilho metálico.',
        imagePath: createProceduralPlateSvgDataUri('after', 'ACESSÓRIOS METÁLICOS'),
        sortOrder: 5,
      },
      {
        catSlug: 'pecas-personalizadas',
        srvSlug: 'cromagem-industrial',
        title: 'Flanges e Componentes Sob Medida',
        description:
          'Proteção anticorrosiva sob especificação técnica para projetos especiais e protótipos.',
        imagePath: createProceduralPlateSvgDataUri('after', 'FLANGE SOB MEDIDA'),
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
        altText: `${item.title} — CROMOFORTE`,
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
        title: 'Flange e Cubo Automotivo Clássico',
        categoryLabel: 'Restauração Automotiva',
        description:
          'Remoção integral de oxidação severa, nivelamento metalúrgico e aplicação de cromo decorativo espelhado.',
        labelSvg: 'CUBO AUTOMOTIVO',
        sortOrder: 1,
      },
      {
        title: 'Êmbolo e Haste de Cilindro Hidráulico',
        categoryLabel: 'Cromagem Dura Industrial',
        description:
          'Decapagem técnica, retífica cilíndrica e deposição eletrolítica de alta dureza contra desgaste abrasivo.',
        labelSvg: 'CILINDRO HIDRÁULICO',
        sortOrder: 2,
      },
      {
        title: 'Tampa de Comando e Coletor de Motocicleta',
        categoryLabel: 'Motocicletas & Custom',
        description:
          'Polimento espelhado em múltiplas etapas e proteção galvânica de alta resistência térmica.',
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
      console.info(`[CROMOFORTE SEED] Administrador inicial criado: ${normalizedEmail}`);
    }
  }
}

const isMain =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  runSeed()
    .then(() => {
      console.info('[CROMOFORTE SEED] Seed concluido com sucesso.');
      process.exit(0);
    })
    .catch((err: unknown) => {
      console.error('[CROMOFORTE SEED] Falha ao executar seed:', err);
      process.exit(1);
    });
}
