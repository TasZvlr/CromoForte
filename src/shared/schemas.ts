import { z } from 'zod';
import {
  CUSTOMER_SEGMENTS,
  PART_CONDITIONS,
  QUOTE_STATUSES,
  SUBSTRATE_MATERIALS,
  VEHICLE_TYPES,
} from './constants.js';

const segmentValues = CUSTOMER_SEGMENTS.map((s) => s.value) as [
  (typeof CUSTOMER_SEGMENTS)[number]['value'],
  ...(typeof CUSTOMER_SEGMENTS)[number]['value'][],
];

const vehicleValues = VEHICLE_TYPES.map((v) => v.value) as [
  (typeof VEHICLE_TYPES)[number]['value'],
  ...(typeof VEHICLE_TYPES)[number]['value'][],
];

const materialValues = SUBSTRATE_MATERIALS.map((m) => m.value) as [
  (typeof SUBSTRATE_MATERIALS)[number]['value'],
  ...(typeof SUBSTRATE_MATERIALS)[number]['value'][],
];

const conditionValues = PART_CONDITIONS.map((c) => c.value) as [
  (typeof PART_CONDITIONS)[number]['value'],
  ...(typeof PART_CONDITIONS)[number]['value'][],
];

const noLineBreaks = (val: string): boolean => !/[\r\n\0]/.test(val);

const SAFE_LOCAL_MEDIA_RE = /^\/media\/[0-9a-f-]{36}\.(jpg|png|webp)$/i;
const SAFE_LOCAL_IMAGE_RE = /^\/images\/[a-z0-9._-]+\.(jpg|jpeg|png|webp)$/i;
const SAFE_HTTPS_URL_RE = /^https:\/\/[^\s"'<>]+$/i;

export function isSafeMediaUrl(val: string): boolean {
  if (!noLineBreaks(val)) return false;
  return (
    SAFE_LOCAL_MEDIA_RE.test(val) ||
    SAFE_LOCAL_IMAGE_RE.test(val) ||
    SAFE_HTTPS_URL_RE.test(val)
  );
}

export const quoteSimulatorSchema = z.object({
  customerSegment: z.enum(segmentValues).default('automotivo_particular'),
  customerName: z
    .string()
    .trim()
    .min(3, 'Informe seu nome ou responsável técnico (mínimo 3 caracteres).')
    .max(120, 'O nome não pode exceder 120 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos no nome.'),
  customerEmail: z
    .string()
    .trim()
    .max(160, 'E-mail muito longo.')
    .refine(noLineBreaks, 'Caracteres inválidos no e-mail.')
    .refine(
      (val) => val === '' || z.string().email().safeParse(val).success,
      'Informe um endereço de e-mail válido.'
    )
    .optional()
    .default(''),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D+/g, ''))
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone/WhatsApp válido com DDD (10 ou 11 dígitos).',
    }),
  cityState: z
    .string()
    .trim()
    .min(2, 'Informe sua cidade e estado (ex.: Salvador - BA).')
    .max(100, 'Cidade/UF excede 100 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos em Cidade/UF.'),
  companyDocument: z
    .string()
    .trim()
    .max(80, 'Empresa/CNPJ excede 80 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos no campo empresa.')
    .optional()
    .default(''),
  vehicleType: z.enum(vehicleValues, {
    message: 'Selecione o tipo de veículo ou aplicação.',
  }),
  partName: z
    .string()
    .trim()
    .min(2, 'Informe qual peça deseja cromar (mínimo 2 caracteres).')
    .max(140, 'Nome da peça excede 140 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos na peça.'),
  substrateMaterial: z
    .enum(materialValues, {
      message: 'Selecione o material aproximado da peça.',
    })
    .default('nao_sei'),
  serviceTitle: z
    .string()
    .trim()
    .min(2, 'Selecione o serviço desejado.')
    .max(100, 'Serviço inválido.')
    .refine(noLineBreaks, 'Serviço inválido.'),
  partCondition: z.enum(conditionValues, {
    message: 'Selecione o estado atual de conservação da peça.',
  }),
  notes: z
    .string()
    .trim()
    .min(8, 'Descreva medidas aproximadas, quantidade ou detalhes da peça (mínimo 8 caracteres).')
    .max(3000, 'Observações excedem 3000 caracteres.'),
  websiteHp: z.string().optional().default(''),
});

export const orderTrackQuerySchema = z.object({
  trackingCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^CF-[A-Z2-9]{4}-[A-Z2-9]{4}$/, 'Informe um código válido no formato CF-XXXX-XXXX.'),
  verifier: z
    .string()
    .trim()
    .min(4, 'Informe os 4 últimos dígitos do telefone ou o e-mail cadastrado.')
    .max(160, 'Dado de verificação inválido.')
    .refine((val) => {
      const onlyDigits = val.replace(/\D+/g, '');
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
      return onlyDigits.length === 4 || isEmail;
    }, 'Informe exatamente os 4 últimos dígitos do telefone ou seu e-mail completo.'),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail administrativo válido.').max(160),
  password: z.string().min(8, 'A senha deve conter ao menos 8 caracteres.').max(200),
});

export const adminServiceSchema = z.object({
  title: z.string().trim().min(3).max(100).refine(noLineBreaks),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug inválido (use letras minúsculas, números e hífen).')
    .max(100),
  description: z.string().trim().min(10).max(600),
  iconName: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Nome de ícone Lucide inválido.')
    .max(50),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).refine(noLineBreaks),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug inválido.')
    .max(80),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminGalleryItemSchema = z.object({
  categoryId: z.coerce.number().int().positive('Selecione uma categoria.'),
  serviceId: z.coerce.number().int().positive().nullable().optional().default(null),
  title: z.string().trim().min(3).max(140).refine(noLineBreaks),
  description: z.string().trim().min(10).max(800),
  imagePath: z
    .string()
    .trim()
    .min(1, 'Imagem obrigatória.')
    .max(500)
    .refine(isSafeMediaUrl, 'URL de imagem inválida. Use upload (/media/), /images/ ou https://.'),
  altText: z.string().trim().min(3).max(180).refine(noLineBreaks),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminBeforeAfterSchema = z.object({
  title: z.string().trim().min(3).max(140).refine(noLineBreaks),
  categoryLabel: z.string().trim().min(2).max(80).refine(noLineBreaks),
  description: z.string().trim().min(10).max(600),
  beforeImagePath: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isSafeMediaUrl(v), 'URL da imagem ANTES inválida.')
    .nullable()
    .optional()
    .default(null),
  afterImagePath: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isSafeMediaUrl(v), 'URL da imagem DEPOIS inválida.')
    .nullable()
    .optional()
    .default(null),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminTestimonialSchema = z.object({
  customerName: z.string().trim().min(2, 'Informe o nome do cliente.').max(100).refine(noLineBreaks),
  customerRoleOrCity: z.string().trim().max(100).refine(noLineBreaks).optional().default(''),
  partOrVehicle: z
    .string()
    .trim()
    .min(2, 'Informe a peça, veículo ou aplicação.')
    .max(120)
    .refine(noLineBreaks),
  serviceTitle: z.string().trim().max(100).refine(noLineBreaks).optional().default(''),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quoteText: z.string().trim().min(12, 'Depoimento muito curto.').max(700),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminCompanySettingsSchema = z.object({
  whatsappE164: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D+/g, ''))
    .refine((digits) => digits.length >= 12 && digits.length <= 15, {
      message: 'Informe o WhatsApp com DDI e DDD apenas em números (ex.: 5571991022674).',
    }),
  phoneDisplay: z.string().trim().min(8, 'Informe o telefone para exibição.').max(40).refine(noLineBreaks),
  cityRegion: z.string().trim().min(2, 'Informe a cidade/UF base.').max(80).refine(noLineBreaks),
  acceptsNationalShipping: z.boolean().default(true),
  email: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'E-mail corporativo inválido.')
    .optional()
    .default(''),
  address: z.string().trim().max(240).refine(noLineBreaks).optional().default(''),
  businessHours: z.string().trim().max(160).refine(noLineBreaks).optional().default(''),
  aboutHistory: z.string().trim().max(1800).optional().default(''),
  yearsExperienceLabel: z.string().trim().max(80).refine(noLineBreaks).optional().default(''),
  googleReviewsUrl: z
    .string()
    .trim()
    .max(400)
    .refine((v) => v === '' || SAFE_HTTPS_URL_RE.test(v), 'Informe uma URL https:// válida do Google.')
    .optional()
    .default(''),
  googleRatingLabel: z.string().trim().max(60).refine(noLineBreaks).optional().default(''),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || isSafeMediaUrl(v), 'URL da logo inválida. Use upload (/media/), /images/ ou https://.')
    .optional()
    .default(''),
});

export const adminOrderStageUpdateSchema = z.object({
  stage: z.coerce.number().int().min(1).max(6),
  publicNote: z.string().trim().max(500).nullable().optional().default(null),
  internalNote: z.string().trim().max(1000).nullable().optional().default(null),
});

export const adminQuoteStatusUpdateSchema = z.object({
  status: z.enum(QUOTE_STATUSES),
});
