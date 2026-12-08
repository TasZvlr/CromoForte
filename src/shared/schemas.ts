import { z } from 'zod';
import { PART_CONDITIONS, QUOTE_STATUSES, VEHICLE_TYPES } from './constants.js';

const vehicleValues = VEHICLE_TYPES.map((v) => v.value) as [
  (typeof VEHICLE_TYPES)[number]['value'],
  ...(typeof VEHICLE_TYPES)[number]['value'][],
];

const conditionValues = PART_CONDITIONS.map((c) => c.value) as [
  (typeof PART_CONDITIONS)[number]['value'],
  ...(typeof PART_CONDITIONS)[number]['value'][],
];

const noLineBreaks = (val: string): boolean => !/[\r\n\0]/.test(val);

export const quoteSimulatorSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(3, 'Informe seu nome completo (mínimo 3 caracteres).')
    .max(120, 'O nome não pode exceder 120 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos no nome.'),
  customerEmail: z
    .string()
    .trim()
    .email('Informe um endereço de e-mail válido.')
    .max(160, 'E-mail muito longo.')
    .refine(noLineBreaks, 'Caracteres inválidos no e-mail.'),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D+/g, ''))
    .refine((digits) => digits.length >= 10 && digits.length <= 11, {
      message: 'Informe um telefone válido com DDD (10 ou 11 dígitos).',
    }),
  vehicleType: z.enum(vehicleValues, {
    message: 'Selecione o tipo de veículo ou aplicação.',
  }),
  partName: z
    .string()
    .trim()
    .min(2, 'Informe qual peça deseja cromar (mínimo 2 caracteres).')
    .max(140, 'Nome da peça excede 140 caracteres.')
    .refine(noLineBreaks, 'Caracteres inválidos na peça.'),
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
    .min(10, 'Descreva dimensões aproximadas, quantidade ou detalhes (mínimo 10 caracteres).')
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
  imagePath: z.string().trim().min(1, 'Imagem obrigatória.').max(500),
  altText: z.string().trim().min(3).max(180).refine(noLineBreaks),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminBeforeAfterSchema = z.object({
  title: z.string().trim().min(3).max(140).refine(noLineBreaks),
  categoryLabel: z.string().trim().min(2).max(80).refine(noLineBreaks),
  description: z.string().trim().min(10).max(600),
  beforeImagePath: z.string().trim().max(500).nullable().optional().default(null),
  afterImagePath: z.string().trim().max(500).nullable().optional().default(null),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const adminOrderStageUpdateSchema = z.object({
  stage: z.coerce.number().int().min(1).max(6),
  publicNote: z.string().trim().max(500).nullable().optional().default(null),
  internalNote: z.string().trim().max(1000).nullable().optional().default(null),
});

export const adminQuoteStatusUpdateSchema = z.object({
  status: z.enum(QUOTE_STATUSES),
});
