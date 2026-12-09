import { loadPublicCompanyProfile } from '../../config/site.js';
import {
  CUSTOMER_SEGMENTS,
  PART_CONDITIONS,
  SUBSTRATE_MATERIALS,
  VEHICLE_TYPES,
} from '../../shared/constants.js';

export interface WhatsappQuoteSummaryInput {
  readonly trackingCode: string;
  readonly customerSegment: string;
  readonly customerName: string;
  readonly cityState: string;
  readonly companyDocument: string;
  readonly partName: string;
  readonly substrateMaterial: string;
  readonly vehicleType: string;
  readonly serviceTitle: string;
  readonly partCondition: string;
  readonly notes: string;
  readonly attachmentCount: number;
}

export async function buildWhatsappQuoteLink(input: WhatsappQuoteSummaryInput): Promise<{
  isConfigured: boolean;
  whatsappUrl: string;
}> {
  const company = await loadPublicCompanyProfile();
  if (!company.isWhatsappConfigured) {
    return { isConfigured: false, whatsappUrl: '' };
  }

  const segmentLabel =
    CUSTOMER_SEGMENTS.find((s) => s.value === input.customerSegment)?.shortLabel ??
    input.customerSegment;
  const vehicleLabel =
    VEHICLE_TYPES.find((v) => v.value === input.vehicleType)?.label ?? input.vehicleType;
  const materialLabel =
    SUBSTRATE_MATERIALS.find((m) => m.value === input.substrateMaterial)?.label ??
    input.substrateMaterial;
  const conditionLabel =
    PART_CONDITIONS.find((c) => c.value === input.partCondition)?.label ?? input.partCondition;

  const lines = [
    `Olá! Registrei uma solicitação de orçamento no site da *Cromoforte*.`,
    `*Protocolo:* ${input.trackingCode}`,
    `*Perfil:* ${segmentLabel}`,
    `*Cliente:* ${input.customerName}`,
  ];

  if (input.companyDocument.trim().length > 0) {
    lines.push(`*Empresa/CNPJ:* ${input.companyDocument.trim()}`);
  }

  lines.push(
    `*Cidade/UF:* ${input.cityState}`,
    `*Aplicação:* ${vehicleLabel}`,
    `*Peça:* ${input.partName}`,
    `*Material:* ${materialLabel}`,
    `*Serviço:* ${input.serviceTitle}`,
    `*Estado atual:* ${conditionLabel}`,
    `*Detalhes:* ${input.notes.slice(0, 320)}`
  );

  if (input.attachmentCount > 0) {
    lines.push(`*Fotos anexadas no painel:* ${input.attachmentCount}`);
  } else {
    lines.push(`Vou enviar as fotos da peça por aqui para avaliação.`);
  }

  const text = lines.join('\n');
  return {
    isConfigured: true,
    whatsappUrl: `https://wa.me/${company.whatsappE164}?text=${encodeURIComponent(text)}`,
  };
}
