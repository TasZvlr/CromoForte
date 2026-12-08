import { ENV } from './env.js';

export interface CompanyContactConfig {
  readonly whatsappE164: string;
  readonly isWhatsappConfigured: boolean;
  readonly phoneDisplay: string;
  readonly isPhoneConfigured: boolean;
  readonly email: string;
  readonly isEmailConfigured: boolean;
  readonly address: string;
  readonly isAddressConfigured: boolean;
  readonly businessHours: string;
  readonly isBusinessHoursConfigured: boolean;
  readonly defaultWhatsappMessage: string;
}

export interface SiteConfig {
  readonly brandUpper: 'CROMOFORTE';
  readonly brandTitle: 'Cromoforte';
  readonly pageTitle: string;
  readonly slogan: string;
  readonly description: string;
  readonly siteUrl: string;
  readonly copyrightYear: number;
  readonly logoImagePath: string;
  readonly model3dGlbPath: string;
  readonly contact: CompanyContactConfig;
}

const cleanDigits = ENV.COMPANY_WHATSAPP_E164.replace(/\D+/g, '');
const hasValidWhatsapp = cleanDigits.length >= 12 && cleanDigits.length <= 15;
const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ENV.COMPANY_EMAIL);

export const SITE_CONFIG: SiteConfig = Object.freeze({
  brandUpper: 'CROMOFORTE',
  brandTitle: 'Cromoforte',
  pageTitle: 'CROMOFORTE | Cromagem Automotiva e Industrial de Alta Performance',
  slogan: 'Revestimentos que Transformam',
  description:
    'Especialistas em cromagem decorativa, cromagem industrial, cromagem dura, recuperação de peças e tratamentos superficiais de alta precisão para os setores automotivo e industrial.',
  siteUrl: ENV.SITE_URL,
  copyrightYear: 2026,
  logoImagePath: ENV.PUBLIC_LOGO_IMAGE_PATH,
  model3dGlbPath: ENV.PUBLIC_3D_MODEL_GLB_PATH,
  contact: Object.freeze({
    whatsappE164: hasValidWhatsapp ? cleanDigits : '',
    isWhatsappConfigured: hasValidWhatsapp,
    phoneDisplay: ENV.COMPANY_PHONE_DISPLAY,
    isPhoneConfigured: ENV.COMPANY_PHONE_DISPLAY.length > 0,
    email: hasValidEmail ? ENV.COMPANY_EMAIL : '',
    isEmailConfigured: hasValidEmail,
    address: ENV.COMPANY_ADDRESS,
    isAddressConfigured: ENV.COMPANY_ADDRESS.length > 0,
    businessHours: ENV.COMPANY_BUSINESS_HOURS,
    isBusinessHoursConfigured: ENV.COMPANY_BUSINESS_HOURS.length > 0,
    defaultWhatsappMessage:
      'Olá! Vim pelo site da CROMOFORTE e gostaria de solicitar uma avaliação técnica.',
  }),
});
