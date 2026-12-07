/**
 * CROMOFORTE - Configuracao Central do Sistema (Fonte Unica da Verdade)
 *
 * Para publicar em producao, ajuste apenas este arquivo (ou as variaveis de
 * ambiente correspondentes). Nenhuma edicao e necessaria em server.ts,
 * renderPage.ts, logo.ts ou api/.
 */

export type AppEnv = 'local' | 'production';
export type MailDriver = 'local' | 'smtp';
export type SmtpEncryption = 'tls' | 'ssl' | '';

export interface ServicoItem {
  readonly titulo: string;
  readonly descricao: string;
  readonly icone: string;
  readonly destaque: boolean;
}

export interface GaleriaItem {
  readonly id: number;
  readonly titulo: string;
  readonly categoria: string;
  readonly descricao: string;
  readonly imagem: string;
}

// ============================================================================
// AMBIENTE E SERVIDOR
// ============================================================================
export const APP_ENV: AppEnv = (process.env.APP_ENV === 'production' ? 'production' : 'local');
export const SERVER_HOST: string = process.env.HOST || '127.0.0.1';
export const SERVER_PORT: number = Number.parseInt(process.env.PORT || '3000', 10);

// ============================================================================
// IDENTIDADE
// ============================================================================
export const SITE_NAME = 'CROMOFORTE';
export const SITE_TITLE = 'CROMOFORTE | Cromagem Automotiva e Industrial de Alta Performance';
export const SITE_SLOGAN = 'Revestimentos que Transformam';
export const SITE_DESCRIPTION =
  'Especialistas em cromagem decorativa, cromagem industrial, cromagem dura, recuperação de peças e tratamentos superficiais de alta precisão para os setores automotivo e industrial.';
export const SITE_URL = process.env.SITE_URL || 'http://localhost:3000';

// Deixe vazio ('') para usar o logotipo vetorial SVG nativo da CROMOFORTE.
// Para usar uma imagem propria, salve o arquivo (ex.: 'assets/img/logo.png')
// e informe o caminho relativo abaixo para substituir o SVG automaticamente em todo o site.
export const LOGO_IMG_PATH = '';

// ============================================================================
// CONTATO E ATENDIMENTO
// ============================================================================
export const CONTACT_ADDRESS = 'Distrito Industrial — São Paulo, SP';
export const CONTACT_PHONE_DISPLAY = '(11) 99999-9999';
export const CONTACT_WHATSAPP_NUMBER = '5511999999999'; // Apenas digitos com DDI (55)
export const CONTACT_WHATSAPP_MSG =
  'Olá! Vim pelo site da CROMOFORTE e gostaria de solicitar um orçamento.';
export const CONTACT_EMAIL = 'contato@cromoforte.com.br';
export const CONTACT_HOURS = 'Segunda a Sexta: 08h às 18h | Sábado: 08h às 12h';

// ============================================================================
// CONFIGURACAO DE E-MAIL / SMTP (ZERO DEPENDENCIAS EXTERNAS)
// ============================================================================
// 'local' -> Registro seguro em log local sem bloquear o envio em desenvolvimento
// 'smtp'  -> Envio autenticado via socket SMTP nativo Node.js (STARTTLS/SSL) para producao
export const MAIL_DRIVER: MailDriver = process.env.MAIL_DRIVER === 'smtp' ? 'smtp' : 'local';
export const SMTP_HOST: string = process.env.SMTP_HOST || 'smtp.cromoforte.com.br';
export const SMTP_PORT: number = Number.parseInt(process.env.SMTP_PORT || '587', 10);
export const SMTP_ENCRYPTION: SmtpEncryption =
  process.env.SMTP_ENCRYPTION === 'ssl'
    ? 'ssl'
    : process.env.SMTP_ENCRYPTION === ''
      ? ''
      : 'tls';
export const SMTP_USER: string = process.env.SMTP_USER || 'orcamentos@cromoforte.com.br';
export const SMTP_PASS: string = process.env.SMTP_PASS || '';
export const MAIL_FROM_EMAIL: string = process.env.MAIL_FROM_EMAIL || 'orcamentos@cromoforte.com.br';
export const MAIL_FROM_NAME = 'CROMOFORTE Orçamentos';
export const MAIL_TO_EMAIL: string = process.env.MAIL_TO_EMAIL || CONTACT_EMAIL;

// ============================================================================
// CATALOGO ESTRUTURADO DE SERVICOS
// ============================================================================
export const SERVICOS_CROMOFORTE: readonly ServicoItem[] = [
  {
    titulo: 'Cromagem Decorativa',
    descricao:
      'Acabamento brilhante e espelhado de alto padrão estético para peças automotivas, acessórios clássicos e metais nobres.',
    icone: 'sparkles',
    destaque: false,
  },
  {
    titulo: 'Cromagem Industrial',
    descricao:
      'Alta resistência contra corrosão, oxidação e atrito intenso para peças sujeitas a desgaste operacional extremo.',
    icone: 'cog',
    destaque: true,
  },
  {
    titulo: 'Cromagem Dura',
    descricao:
      'Aumento significativo da dureza superficial, vida útil e precisão dimensional de componentes mecânicos e hidráulicos.',
    icone: 'shield-check',
    destaque: false,
  },
  {
    titulo: 'Recuperação de Peças',
    descricao:
      'Restauração metalúrgica e dimensional completa de eixos, hastes, cilindros e componentes desgastados em operação.',
    icone: 'wrench',
    destaque: false,
  },
  {
    titulo: 'Cromagem Rápida',
    descricao:
      'Serviço expresso com fluxo prioritário para demandas urgentes e paradas de linha sem abrir mão da qualidade técnica.',
    icone: 'zap',
    destaque: false,
  },
  {
    titulo: 'Tratamentos Especiais',
    descricao:
      'Soluções personalizadas de preparação superficial, polimento técnico e revestimento sob especificação de engenharia.',
    icone: 'sliders-horizontal',
    destaque: false,
  },
];

// ============================================================================
// GALERIA DE PROJETOS
// ============================================================================
export const GALERIA_CROMOFORTE: readonly GaleriaItem[] = [
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-01.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-01.jpg'
  {
    id: 1,
    titulo: 'Hastes Hidráulicas de Precisão',
    categoria: 'Cromagem Dura',
    descricao:
      'Revestimento em cromo duro com retífica cilíndrica e controle micrométrico de camada para cilindros industriais.',
    imagem:
      'https://images.unsplash.com/photo-1537462715879-360eeb61a0ad?auto=format&fit=crop&w=1200&q=80',
  },
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-02.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-02.jpg'
  {
    id: 2,
    titulo: 'Conjunto de Escapamento e Coletor',
    categoria: 'Cromagem Decorativa',
    descricao:
      'Polimento espelhado de alto brilho com camadas preparatórias de cobre e níquel para máxima durabilidade estética.',
    imagem:
      'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1200&q=80',
  },
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-03.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-03.jpg'
  {
    id: 3,
    titulo: 'Engrenagens e Eixos Industriais',
    categoria: 'Cromagem Industrial',
    descricao:
      'Proteção anticorrosiva e redução do coeficiente de atrito para conjuntos de transmissão sob carga contínua.',
    imagem:
      'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
  },
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-04.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-04.jpg'
  {
    id: 4,
    titulo: 'Restauração de Componentes Automotivos',
    categoria: 'Recuperação de Peças',
    descricao:
      'Recuperação completa de superfícies metálicas oxidadas com acabamento uniforme e aderência metalúrgica certificada.',
    imagem:
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1200&q=80',
  },
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-05.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-05.jpg'
  {
    id: 5,
    titulo: 'Moldes e Matrizes Usinadas',
    categoria: 'Tratamentos Especiais',
    descricao:
      'Camada técnica de alta dureza para desmoldagem limpa, resistência térmica e aumento da vida útil do ferramental.',
    imagem:
      'https://images.unsplash.com/photo-1565043666747-69f6646db940?auto=format&fit=crop&w=1200&q=80',
  },
  // Para usar foto local, salve o arquivo em assets/img/galeria/projeto-06.jpg e substitua a URL abaixo por 'assets/img/galeria/projeto-06.jpg'
  {
    id: 6,
    titulo: 'Válvulas e Peças de Alta Pressão',
    categoria: 'Cromagem Rápida',
    descricao:
      'Revestimento técnico com turnaround acelerado para atendimento emergencial de manutenção industrial.',
    imagem:
      'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=1200&q=80',
  },
];
