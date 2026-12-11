import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { companySettings } from '../db/schema.js';
import type { PublicCompanyProfileDto } from '../shared/types.js';
import { ENV } from './env.js';

export interface CompanyContactConfig {
  readonly whatsappE164: string;
  readonly isWhatsappConfigured: boolean;
  readonly phoneDisplay: string;
  readonly isPhoneConfigured: boolean;
  readonly cityRegion: string;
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
  readonly contact: CompanyContactConfig;
}

function sanitizeWhatsappDigits(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  return digits.length >= 12 && digits.length <= 15 ? digits : '';
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

const envWhatsapp = sanitizeWhatsappDigits(ENV.COMPANY_WHATSAPP_E164) || '5571991022674';
const envPhoneDisplay = ENV.COMPANY_PHONE_DISPLAY.trim() || '(71) 9 9102-2674';
const envEmail = isValidEmail(ENV.COMPANY_EMAIL) ? ENV.COMPANY_EMAIL.trim() : '';

export const SITE_CONFIG: SiteConfig = Object.freeze({
  brandUpper: 'CROMOFORTE',
  brandTitle: 'Cromoforte',
  pageTitle: 'Cromoforte | Cromagem Automotiva e Industrial em Salvador - BA',
  slogan: 'Engenharia de Superfícies e Acabamento Metálico de Alto Padrão',
  description:
    'A Cromoforte é especialista em cromagem decorativa automotiva, cromo duro industrial, recuperação de peças e tratamentos galvânicos em Salvador - BA, recebendo peças de todo o Brasil.',
  siteUrl: ENV.SITE_URL,
  copyrightYear: 2026,
  logoImagePath: ENV.PUBLIC_LOGO_IMAGE_PATH.trim() || '/images/logo-cromoforte.webp',
  contact: Object.freeze({
    whatsappE164: envWhatsapp,
    isWhatsappConfigured: envWhatsapp.length > 0,
    phoneDisplay: envPhoneDisplay,
    isPhoneConfigured: envPhoneDisplay.length > 0,
    cityRegion: ENV.COMPANY_CITY_REGION.trim() || 'Salvador - BA',
    email: envEmail,
    isEmailConfigured: envEmail.length > 0,
    address: ENV.COMPANY_ADDRESS.trim(),
    isAddressConfigured: ENV.COMPANY_ADDRESS.trim().length > 0,
    businessHours: ENV.COMPANY_BUSINESS_HOURS.trim(),
    isBusinessHoursConfigured: ENV.COMPANY_BUSINESS_HOURS.trim().length > 0,
    defaultWhatsappMessage:
      'Olá! Vim pelo site da Cromoforte e gostaria de solicitar uma avaliação técnica.',
  }),
});

export async function loadPublicCompanyProfile(): Promise<PublicCompanyProfileDto> {
  try {
    const [row] = await db
      .select()
      .from(companySettings)
      .where(eq(companySettings.id, 1))
      .limit(1);

    if (row) {
      const wa = sanitizeWhatsappDigits(row.whatsappE164) || SITE_CONFIG.contact.whatsappE164;
      const phone = row.phoneDisplay.trim() || SITE_CONFIG.contact.phoneDisplay;
      const city = row.cityRegion.trim() || SITE_CONFIG.contact.cityRegion;
      const email = isValidEmail(row.email) ? row.email.trim() : '';
      const logoUrl = row.logoUrl.trim() || SITE_CONFIG.logoImagePath.trim();

      return {
        whatsappE164: wa,
        isWhatsappConfigured: wa.length > 0,
        phoneDisplay: phone,
        isPhoneConfigured: phone.length > 0,
        cityRegion: city,
        acceptsNationalShipping: row.acceptsNationalShipping,
        email,
        isEmailConfigured: email.length > 0,
        address: row.address.trim(),
        isAddressConfigured: row.address.trim().length > 0,
        businessHours: row.businessHours.trim(),
        isBusinessHoursConfigured: row.businessHours.trim().length > 0,
        aboutHistory: row.aboutHistory.trim(),
        yearsExperienceLabel: row.yearsExperienceLabel.trim(),
        googleReviewsUrl: row.googleReviewsUrl.trim(),
        googleRatingLabel: row.googleRatingLabel.trim(),
        logoUrl,
        defaultWhatsappMessage: SITE_CONFIG.contact.defaultWhatsappMessage,
      };
    }
  } catch {
    // Fallback seguro para SITE_CONFIG caso tabela ainda esteja inicializando
  }

  return {
    whatsappE164: SITE_CONFIG.contact.whatsappE164,
    isWhatsappConfigured: SITE_CONFIG.contact.isWhatsappConfigured,
    phoneDisplay: SITE_CONFIG.contact.phoneDisplay,
    isPhoneConfigured: SITE_CONFIG.contact.isPhoneConfigured,
    cityRegion: SITE_CONFIG.contact.cityRegion,
    acceptsNationalShipping: true,
    email: SITE_CONFIG.contact.email,
    isEmailConfigured: SITE_CONFIG.contact.isEmailConfigured,
    address: SITE_CONFIG.contact.address,
    isAddressConfigured: SITE_CONFIG.contact.isAddressConfigured,
    businessHours: SITE_CONFIG.contact.businessHours,
    isBusinessHoursConfigured: SITE_CONFIG.contact.isBusinessHoursConfigured,
    aboutHistory: '',
    yearsExperienceLabel: '',
    googleReviewsUrl: '',
    googleRatingLabel: '',
    logoUrl: SITE_CONFIG.logoImagePath.trim(),
    defaultWhatsappMessage: SITE_CONFIG.contact.defaultWhatsappMessage,
  };
}
