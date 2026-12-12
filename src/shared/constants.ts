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

export const CUSTOMER_SEGMENTS = [
  {
    value: 'automotivo_particular',
    label: 'Automotivo / Restauração / Particular',
    shortLabel: 'Automotivo / Particular',
  },
  {
    value: 'industrial_b2b',
    label: 'Industrial / Empresa (B2B)',
    shortLabel: 'Industrial / B2B',
  },
] as const;

export type CustomerSegmentValue = (typeof CUSTOMER_SEGMENTS)[number]['value'];

export const VEHICLE_TYPES = [
  { value: 'carro', label: 'Carro / Clássico / Custom' },
  { value: 'moto', label: 'Motocicleta' },
  { value: 'caminhao', label: 'Caminhão / Pesado' },
  { value: 'nautico_outro', label: 'Náutico / Arquitetura / Acessório' },
  { value: 'industrial_outro', label: 'Equipamento Industrial / Hidráulico' },
] as const;

export type VehicleTypeValue = (typeof VEHICLE_TYPES)[number]['value'];

export const SUBSTRATE_MATERIALS = [
  {
    value: 'aco_ferro',
    label: 'Aço Carbono / Ferro',
    compatibilityBadge: 'Compatibilidade Direta',
    technicalNote:
      'Excelente aderência tanto para cromagem decorativa multicamada (cobre-níquel-cromo) quanto para cromo duro industrial.',
  },
  {
    value: 'inox',
    label: 'Aço Inoxidável',
    compatibilityBadge: 'Compatibilidade Direta',
    technicalNote:
      'Recebe ativação eletroquímica específica para espelhamento uniforme e máxima resistência contra oxidação.',
  },
  {
    value: 'cobre_latao',
    label: 'Cobre, Latão ou Bronze',
    compatibilityBadge: 'Compatibilidade Nobre',
    technicalNote:
      'Substratos nobres de altíssima condutividade que permitem nivelamento ótico superior em emblemas, frisos e metais sanitários/clássicos.',
  },
  {
    value: 'zamac',
    label: 'Zamac (Liga Injetada)',
    compatibilityBadge: 'Preparação Especial',
    technicalNote:
      'Comum em maçanetas, grades e emblemas antigos. Exige decapagem controlada e preenchimento técnico de porosidades antes do banho.',
  },
  {
    value: 'aluminio',
    label: 'Alumínio / Liga Leve',
    compatibilityBadge: 'Preparação Especial',
    technicalNote:
      'Comum em rodas, tampas de motor e peças de moto. Requer pré-tratamento químico específico (zincato) para ancoragem segura.',
  },
  {
    value: 'plastico_abs',
    label: 'Plástico ABS Automotivo',
    compatibilityBadge: 'Sob Avaliação Técnica',
    technicalNote:
      'Exige condicionamento superficial condutivo específico para ABS íntegro, sem trincas térmicas ou ressecamento estrutural.',
  },
  {
    value: 'nao_sei',
    label: 'Não tenho certeza (avaliar pelas fotos)',
    compatibilityBadge: 'Identificação na Triagem',
    technicalNote:
      'Nossa equipe identifica o material pelas fotos e confirma na inspeção física da peça em bancada.',
  },
] as const;

export type SubstrateMaterialValue = (typeof SUBSTRATE_MATERIALS)[number]['value'];

export const PART_CONDITIONS = [
  {
    value: 'bom_estado',
    label: 'Bom estado superficial (peça íntegra)',
    visualTitle: 'Superfície lisa, sem ferrugem ativa',
    visualGuide:
      'Peça nova ou bem conservada, sem furos nem amassados. Exige preparação leve, polimento e banho galvânico.',
  },
  {
    value: 'desgaste_leve',
    label: 'Desgaste leve / perda de brilho ou cromo antigo fosco',
    visualTitle: 'Cromo antigo opaco ou microrriscos',
    visualGuide:
      'Precisa de desplacamento químico da camada antiga, repolimento técnico espelhado e novo banho completo.',
  },
  {
    value: 'oxidacao_moderada',
    label: 'Oxidação moderada / pontos de ferrugem superficial',
    visualTitle: 'Manchas de ferrugem ou descascamento',
    visualGuide:
      'Exige decapagem química, lixamento progressivo de nivelamento e camada base reforçada antes do cromo.',
  },
  {
    value: 'oxidacao_severa',
    label: 'Corrosão profunda (furinhos/pitting), desgaste dimensional ou amassado',
    visualTitle: 'Porosidade profunda, desgaste de eixo ou deformação',
    visualGuide:
      'Demanda recuperação metalúrgica (enchimento, funilaria fina ou retífica cilíndrica industrial) antes do revestimento.',
  },
] as const;

export type PartConditionValue = (typeof PART_CONDITIONS)[number]['value'];

export const QUOTE_STATUSES = ['pending', 'reviewing', 'converted', 'archived'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const ALLOWED_UPLOAD_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedUploadMime = (typeof ALLOWED_UPLOAD_MIMES)[number];

export const MAX_QUOTE_FILES = 3;
export const MAX_UPLOAD_FILE_BYTES = 4 * 1024 * 1024; // 4 MB por arquivo (seguro para serverless)
export const MAX_COMBINED_QUOTE_UPLOAD_BYTES = Math.floor(3.8 * 1024 * 1024); // ~3,8 MB combinados (teto seguro abaixo dos 4,5 MB da Vercel)

export const AVERAGE_LEAD_TIME_LABEL = '14 a 30 dias úteis';

export const LEAD_TIME_PROCESS_SUMMARY =
  'Processo completo em bancada: descromo químico, polimento mecânico espelhado e banhos sequenciais de cobre, níquel e cromo.';

export const SERVICE_LEAD_TIMES_BY_SLUG: Readonly<Record<string, string>> = {
  'cromagem-decorativa': '14 a 20 dias úteis',
  'cromagem-dura': '20 a 30 dias úteis',
  'cromagem-industrial': '20 a 30 dias úteis',
  'recuperacao-de-pecas': '20 a 30 dias úteis',
  'cromagem-rapida': '14 a 20 dias úteis',
  'tratamentos-especiais': '20 a 30 dias úteis',
};

export function getServiceLeadTime(slug: string): string {
  return SERVICE_LEAD_TIMES_BY_SLUG[slug] ?? AVERAGE_LEAD_TIME_LABEL;
}

export const DIFERENCIAIS_CROMOFORTE: readonly string[] = [
  'Preparação metalúrgica: descromo, polimento mecânico espelhado e banhos de cobre, níquel e cromo',
  'Atendimento automotivo (restauração/custom) e industrial (cromo duro) em Salvador e Bahia',
  'Prazo médio transparente de 14 a 30 dias úteis com controle de aderência e espessura',
  'Sede em Salvador - BA com envio e recebimento para todo o Brasil via Correios e transportadoras',
  'Triagem transparente por foto antes do envio — orçamento sob análise da peça',
  'Rastreamento online por protocolo em todas as etapas do processo galvânico',
];

export const NATIONAL_SHIPPING_STEPS = [
  {
    step: '01',
    icon: 'message-circle',
    title: 'Triagem por Foto',
    description:
      'Envie fotos e medidas pelo simulador do site e confirme a viabilidade técnica no WhatsApp (71) 9 9102-2674 antes de despachar.',
  },
  {
    step: '02',
    icon: 'package',
    title: 'Embalagem e Despacho',
    description:
      'Proteja extremidades e roscas com plástico-bolha e papelão firme. Envie pelos Correios ou transportadora para nossa base em Salvador - BA.',
  },
  {
    step: '03',
    icon: 'shield-check',
    title: 'Bancada e Banhos (14 a 30 dias úteis)',
    description:
      'Após aprovação do orçamento definitivo, executamos descromo, polimento espelhado e banhos de cobre, níquel e cromo com protocolo rastreável.',
  },
  {
    step: '04',
    icon: 'truck',
    title: 'Inspeção Final e Retorno',
    description:
      'Após controle de qualidade do acabamento cromado, embalamos a peça com proteção anticorrosiva para retirada em Salvador ou despacho para todo o Brasil.',
  },
] as const;

export const POST_CHROME_CARE_RULES = [
  {
    title: 'Lavagem sempre neutra',
    detail:
      'Lave apenas com água doce e sabão neutro usando pano de microfibra macio. Nunca utilize palha de aço, esponja abrasiva, ácido, limpa-baú ou desengraxante alcalino forte.',
  },
  {
    title: 'Proteção contra maresia (Litoral / Salvador)',
    detail:
      'Em regiões litorâneas, enxágue o salitre regularmente, seque por completo e aplique cera automotiva de carnaúba sem abrasivos ou protetivo silicone a cada 30 dias.',
  },
  {
    title: 'Cromo Duro Industrial',
    detail:
      'Em hastes e cilindros hidráulicos, mantenha raspadores e retentores limpos e lubrificados para evitar risco por contaminantes sólidos abrasivos.',
  },
  {
    title: 'Cobertura de Garantia Técnica',
    detail:
      'A garantia cobre defeitos de aderência ou desplacamento espontâneo do banho galvânico. Não cobre impactos mecânicos, riscos por abrasão, ataque químico ácido/alcalino ou falta de manutenção contra salinidade.',
  },
] as const;

export const FAQ_ITEMS = [
  {
    question: 'Qual é o prazo médio de entrega da cromagem na Cromoforte?',
    answer:
      'O prazo médio é de 14 a 30 dias úteis após a aprovação do orçamento e o recebimento da peça em bancada. Peças menores, decorativas ou de polimento direto costumam levar de 14 a 20 dias úteis; já peças maiores, restaurações com corrosão/descromo ou lotes industriais levam de 20 a 30 dias úteis. Esse prazo garante todas as etapas reais do processo artesanal e industrial: descromo, polimento mecânico espelhado e banhos sequenciais de cobre, níquel e cromo.',
  },
  {
    question: 'Por que o simulador não informa um preço automático na hora?',
    answer:
      'Na galvanoplastia real, o orçamento é feito sob análise da peça: o valor depende da área superficial, do material base (aço, zamac, alumínio, inox, ABS), da necessidade de descromo antigo e do nível de corrosão ou retífica. A avaliação por foto garante um orçamento honesto e sem surpresas.',
  },
  {
    question: 'Quais materiais a Cromoforte consegue cromar?',
    answer:
      'Trabalhamos com aço carbono, ferro, aço inox, cobre, latão, bronze, além de linhas de preparação específica para zamac, alumínio e plástico ABS automotivo íntegro (mediante avaliação técnica da peça).',
  },
  {
    question: 'Qual a diferença entre Cromagem Decorativa e Cromo Duro Industrial?',
    answer:
      'A cromagem decorativa foca em estética espelhada e proteção anticorrosiva com banhos sequenciais de cobre, níquel e cromo para carros, motos e acessórios. Já o cromo duro deposita uma camada espessa diretamente sobre o metal base para máxima dureza superficial, baixo atrito e recuperação dimensional de hastes, eixos e cilindros industriais.',
  },
  {
    question: 'Moro fora de Salvador. Posso enviar minhas peças pelos Correios ou transportadora?',
    answer:
      'Sim. Atendemos clientes de Salvador, interior da Bahia e todo o Brasil via Correios e transportadoras. Basta realizar a pré-avaliação com fotos pelo simulador ou WhatsApp (71) 9 9102-2674 para receber as instruções seguras de embalagem, envio e previsão de prazo (14 a 30 dias úteis em bancada mais o transporte).',
  },
  {
    question: 'Como proteger peças cromadas contra a maresia?',
    answer:
      'Evite deixar água salina secar sobre a peça, lave periodicamente com shampoo automotivo neutro, seque com microfibra limpa e mantenha uma película protetora de cera automotiva não abrasiva. Nunca use produtos ácidos ou pastas agressivas.',
  },
  {
    question: 'Como acompanho o andamento do meu serviço?',
    answer:
      'Ao registrar sua solicitação no site, você recebe um protocolo único no formato CF-XXXX-XXXX. Basta informá-lo na seção de Acompanhamento junto com os 4 últimos dígitos do seu telefone ou seu e-mail.',
  },
] as const;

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
      'Acabamento espelhado de alto brilho e proteção anticorrosiva para carros clássicos, motos custom, rodas, grades e acessórios metálicos.',
    iconName: 'sparkles',
    isFeatured: false,
    sortOrder: 1,
  },
  {
    slug: 'cromagem-dura',
    title: 'Cromo Duro Industrial',
    description:
      'Deposição eletrolítica de alta dureza superficial, baixo coeficiente de atrito e resistência severa ao desgaste para hastes, eixos e cilindros.',
    iconName: 'shield-check',
    isFeatured: true,
    sortOrder: 2,
  },
  {
    slug: 'cromagem-industrial',
    title: 'Cromagem Industrial Anticorrosiva',
    description:
      'Blindagem técnica contra oxidação, ataque químico moderado e fadiga superficial para componentes fabris, moldes e ferramentas.',
    iconName: 'cog',
    isFeatured: false,
    sortOrder: 3,
  },
  {
    slug: 'recuperacao-de-pecas',
    title: 'Recuperação e Restauração de Peças',
    description:
      'Desplacamento químico seguro, remoção de corrosão profunda, nivelamento metalúrgico e recuperação dimensional de peças raras ou desgastadas.',
    iconName: 'wrench',
    isFeatured: false,
    sortOrder: 4,
  },
  {
    slug: 'cromagem-rapida',
    title: 'Atendimento Expresso (Parada de Máquina)',
    description:
      'Fluxo prioritário sob agendamento para manutenção industrial urgente e reposição crítica sem abrir mão do controle de camada.',
    iconName: 'zap',
    isFeatured: false,
    sortOrder: 5,
  },
  {
    slug: 'tratamentos-especiais',
    title: 'Preparação em Zamac, Alumínio e ABS',
    description:
      'Pré-tratamentos químicos especializados e polimento técnico para ligas leves, injetados em zamac e componentes automotivos em ABS.',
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
  { slug: 'carros', name: 'Carros & Clássicos', sortOrder: 1 },
  { slug: 'motocicletas', name: 'Motocicletas', sortOrder: 2 },
  { slug: 'rodas', name: 'Rodas & Cubos', sortOrder: 3 },
  { slug: 'acessorios', name: 'Acessórios & Emblemas', sortOrder: 4 },
  { slug: 'pecas-personalizadas', name: 'Peças Personalizadas', sortOrder: 5 },
  { slug: 'industrial', name: 'Industrial & Hidráulica', sortOrder: 6 },
];
