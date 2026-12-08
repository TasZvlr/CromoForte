export const ORDER_STAGES = [
  { stage: 1, key: 'solicitacao_recebida', label: 'Solicitação recebida' },
  { stage: 2, key: 'peca_em_avaliacao', label: 'Peça em avaliação' },
  { stage: 3, key: 'servico_aprovado', label: 'Serviço aprovado' },
  { stage: 4, key: 'em_processamento', label: 'Em processamento' },
  { stage: 5, key: 'finalizado', label: 'Finalizado' },
  { stage: 6, key: 'disponivel_retirada_entrega', label: 'Disponível para retirada ou entrega' },
] as const;

export type OrderStageNumber = (typeof ORDER_STAGES)[number]['stage'];

export function getOrderStageLabel(stage: number): string {
  const found = ORDER_STAGES.find((item) => item.stage === stage);
  return found ? found.label : ORDER_STAGES[0].label;
}

export const VEHICLE_TYPES = [
  { value: 'carro', label: 'Carro / Automóvel' },
  { value: 'moto', label: 'Motocicleta' },
  { value: 'caminhao', label: 'Caminhão / Pesado' },
  { value: 'bicicleta', label: 'Bicicleta' },
  { value: 'industrial_outro', label: 'Peça Industrial / Outro' },
] as const;

export type VehicleTypeValue = (typeof VEHICLE_TYPES)[number]['value'];

export const PART_CONDITIONS = [
  { value: 'bom_estado', label: 'Bom estado superficial' },
  { value: 'desgaste_leve', label: 'Desgaste leve / perda de brilho' },
  { value: 'oxidacao_moderada', label: 'Oxidação moderada / riscos superficiais' },
  { value: 'oxidacao_severa', label: 'Oxidação severa / peça danificada' },
] as const;

export type PartConditionValue = (typeof PART_CONDITIONS)[number]['value'];

export const QUOTE_STATUSES = ['pending', 'reviewing', 'converted', 'archived'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const ALLOWED_UPLOAD_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedUploadMime = (typeof ALLOWED_UPLOAD_MIMES)[number];

export const MAX_QUOTE_FILES = 3;
export const MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024; // 5 MB por arquivo

export const DIFERENCIAIS_CROMOFORTE: readonly string[] = [
  'Tecnologia de ponta',
  'Equipe qualificada',
  'Processos certificados',
  'Atendimento personalizado',
  'Compromisso com prazos',
  'Soluções sustentáveis',
];

export interface SeedServiceDefinition {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly iconName: string;
  readonly isFeatured: boolean;
  readonly sortOrder: number;
}

export const DEFAULT_SERVICES_SEED: readonly SeedServiceDefinition[] = [
  {
    slug: 'cromagem-decorativa',
    title: 'Cromagem Decorativa',
    description:
      'Acabamento brilhante e espelhado de alto padrão estético para peças automotivas, acessórios clássicos e metais nobres.',
    iconName: 'sparkles',
    isFeatured: false,
    sortOrder: 1,
  },
  {
    slug: 'cromagem-industrial',
    title: 'Cromagem Industrial',
    description:
      'Alta resistência contra corrosão, oxidação e atrito intenso para peças sujeitas a desgaste operacional extremo.',
    iconName: 'cog',
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: 'cromagem-dura',
    title: 'Cromagem Dura',
    description:
      'Aumento significativo da dureza superficial, vida útil e precisão dimensional de componentes mecânicos e hidráulicos.',
    iconName: 'shield-check',
    isFeatured: false,
    sortOrder: 3,
  },
  {
    slug: 'recuperacao-de-pecas',
    title: 'Recuperação de Peças',
    description:
      'Restauração metalúrgica e dimensional completa de eixos, hastes, cilindros e componentes desgastados em operação.',
    iconName: 'wrench',
    isFeatured: false,
    sortOrder: 4,
  },
  {
    slug: 'cromagem-rapida',
    title: 'Cromagem Rápida',
    description:
      'Serviço expresso com fluxo prioritário para demandas urgentes e paradas de linha sem abrir mão da qualidade técnica.',
    iconName: 'zap',
    isFeatured: false,
    sortOrder: 5,
  },
  {
    slug: 'tratamentos-especiais',
    title: 'Tratamentos Especiais',
    description:
      'Soluções personalizadas de preparação superficial, polimento técnico e revestimento sob especificação de engenharia.',
    iconName: 'sliders-horizontal',
    isFeatured: false,
    sortOrder: 6,
  },
];

export interface SeedCategoryDefinition {
  readonly slug: string;
  readonly name: string;
  readonly sortOrder: number;
}

export const DEFAULT_CATEGORIES_SEED: readonly SeedCategoryDefinition[] = [
  { slug: 'carros', name: 'Carros', sortOrder: 1 },
  { slug: 'motocicletas', name: 'Motocicletas', sortOrder: 2 },
  { slug: 'rodas', name: 'Rodas', sortOrder: 3 },
  { slug: 'acessorios', name: 'Acessórios', sortOrder: 4 },
  { slug: 'pecas-personalizadas', name: 'Peças Personalizadas', sortOrder: 5 },
  { slug: 'industrial', name: 'Industrial', sortOrder: 6 },
];
