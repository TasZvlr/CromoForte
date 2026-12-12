import nodemailer from 'nodemailer';
import { ENV } from '../../config/env.js';
import { loadPublicCompanyProfile } from '../../config/site.js';
import { PART_CONDITIONS, VEHICLE_TYPES } from '../../shared/constants.js';
import { escapeHtml } from '../views/logo.js';

export interface QuoteNotificationPayload {
  readonly trackingCode: string;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly customerPhoneFormatted: string;
  readonly vehicleType: string;
  readonly partName: string;
  readonly serviceTitle: string;
  readonly partCondition: string;
  readonly notes: string;
  readonly attachmentCount: number;
}

export async function sendQuoteNotificationEmail(
  payload: QuoteNotificationPayload
): Promise<boolean> {
  const vehicleLabel =
    VEHICLE_TYPES.find((v) => v.value === payload.vehicleType)?.label ?? payload.vehicleType;
  const conditionLabel =
    PART_CONDITIONS.find((c) => c.value === payload.partCondition)?.label ?? payload.partCondition;

  const company = await loadPublicCompanyProfile();
  const toEmail = ENV.MAIL_TO_ADDRESS || company.email;
  const fromEmail = ENV.MAIL_FROM_ADDRESS || 'no-reply@cromoforte.local';
  const subject = `[Cromoforte ${payload.trackingCode}] Orçamento — ${payload.partName} (${payload.serviceTitle})`;

  const customerEmailDisplay = payload.customerEmail.trim() || 'Não informado';

  if (ENV.MAIL_DRIVER === 'log' || !toEmail) {
    console.info(
      `[Cromoforte MAIL LOG] Protocolo=${payload.trackingCode} | Cliente=${payload.customerName} <${customerEmailDisplay}> | Peca=${payload.partName} | Servico=${payload.serviceTitle} | Fotos=${payload.attachmentCount}`
    );
    return false;
  }

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:24px;background:#08090c;color:#f8fafc;font-family:Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#161922;border:1px solid #282e3c;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;background:#0e1015;border-bottom:2px solid #06b6d4;">
        <h1 style="margin:0;font-size:20px;color:#f8fafc;">Cromo<span style="color:#22d3ee;">forte</span> — Solicitação ${escapeHtml(payload.trackingCode)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;font-size:14px;line-height:1.6;">
        <p><strong>Protocolo:</strong> ${escapeHtml(payload.trackingCode)}</p>
        <p><strong>Cliente:</strong> ${escapeHtml(payload.customerName)}</p>
        <p><strong>E-mail:</strong> ${escapeHtml(customerEmailDisplay)}</p>
        <p><strong>Telefone:</strong> ${escapeHtml(payload.customerPhoneFormatted)}</p>
        <p><strong>Aplicação:</strong> ${escapeHtml(vehicleLabel)}</p>
        <p><strong>Peça:</strong> ${escapeHtml(payload.partName)}</p>
        <p><strong>Serviço:</strong> ${escapeHtml(payload.serviceTitle)}</p>
        <p><strong>Estado da Peça:</strong> ${escapeHtml(conditionLabel)}</p>
        <p><strong>Fotos Anexadas:</strong> ${payload.attachmentCount} arquivo(s) no Painel /admin</p>
        <hr style="border:none;border-top:1px solid #334155;margin:16px 0;">
        <p><strong>Detalhes Técnicos:</strong><br>${escapeHtml(payload.notes).replaceAll('\n', '<br>')}</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    const transporter = nodemailer.createTransport({
      host: ENV.SMTP_HOST,
      port: ENV.SMTP_PORT,
      secure: ENV.SMTP_SECURE,
      auth:
        ENV.SMTP_USER.length > 0
          ? {
              user: ENV.SMTP_USER,
              pass: ENV.SMTP_PASS,
            }
          : undefined,
      connectionTimeout: 10000,
    });

    await transporter.sendMail({
      from: `"${ENV.MAIL_FROM_NAME}" <${fromEmail}>`,
      to: toEmail,
      ...(payload.customerEmail.trim().length > 0
        ? {
            replyTo: `"${payload.customerName.replace(/["\r\n]/g, '')}" <${payload.customerEmail.trim()}>`,
          }
        : {}),
      subject,
      html,
    });

    return true;
  } catch (err) {
    console.error('[CROMOFORTE SMTP] Falha no envio de notificacao:', err);
    return false;
  }
}
