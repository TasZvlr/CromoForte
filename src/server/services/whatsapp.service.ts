import { SITE_CONFIG } from '../../config/site.js';
import { PART_CONDITIONS, VEHICLE_TYPES } from '../../shared/constants.js';

export interface WhatsappQuoteSummaryInput {
  readonly trackingCode: string;
  readonly customerName: string;
  readonly partName: string;
  readonly vehicleType: string;
  readonly serviceTitle: string;
  readonly partCondition: string;
  readonly attachmentCount: number;
}

export function buildWhatsappQuoteLink(input: WhatsappQuoteSummaryInput): {
  isConfigured: boolean;
  whatsappUrl: string;
} {
  if (!SITE_CONFIG.contact.isWhatsappConfigured) {
    return { isConfigured: false, whatsappUrl: '' };
  }

  const vehicleLabel =
    VEHICLE_TYPES.find((v) => v.value === input.vehicleType)?.label ?? input.vehicleType;
  const conditionLabel =
    PART_CONDITIONS.find((c) => c.value === input.partCondition)?.label ?? input.partCondition;

  const lines = [
    `Olá! Solicitei uma avaliação técnica no site da CROMOFORTE.`,
    `Protocolo: ${input.trackingCode}`,
    `Cliente: ${input.customerName}`,
    `Aplicação: ${vehicleLabel}`,
    `Peça: ${input.partName}`,
    `Serviço: ${input.serviceTitle}`,
    `Estado atual: ${conditionLabel}`,
  ];

  if (input.attachmentCount > 0) {
    lines.push(`Fotos enviadas no sistema: ${input.attachmentCount}`);
  }

  const text = lines.join('\n');
  return {
    isConfigured: true,
    whatsappUrl: `https://wa.me/${SITE_CONFIG.contact.whatsappE164}?text=${encodeURIComponent(text)}`,
  };
}
