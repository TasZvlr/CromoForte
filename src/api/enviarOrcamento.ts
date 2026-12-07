import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import {
  CONTACT_WHATSAPP_NUMBER,
  MAIL_DRIVER,
  MAIL_FROM_EMAIL,
  MAIL_FROM_NAME,
  MAIL_TO_EMAIL,
  SERVICOS_CROMOFORTE,
  SMTP_ENCRYPTION,
  SMTP_HOST,
  SMTP_PASS,
  SMTP_PORT,
  SMTP_USER,
} from '../config.js';
import { escapeHtml } from '../renderPage.js';
import {
  appendSetCookie,
  buildCookie,
  createRateLimitValue,
  RATE_LIMIT_COOKIE_NAME,
  readRateLimitTimestamp,
  verifyCsrf,
} from '../security.js';

export interface QuoteRequestBody {
  csrf_token?: string;
  website_hp?: string;
  nome?: string;
  email?: string;
  telefone?: string;
  servico?: string;
  mensagem?: string;
}

export interface QuoteResponse {
  statusCode: number;
  payload: {
    success: boolean;
    message: string;
    errors?: string[];
    whatsapp_url?: string;
  };
  newRateLimitTimestamp?: number;
}

function stripHeaderBreaks(value: string): string {
  return value.replace(/[\r\n\0]/g, '').trim();
}

function encodeMimeHeader(text: string): string {
  return `=?UTF-8?B?${Buffer.from(stripHeaderBreaks(text), 'utf8').toString('base64')}?=`;
}

function chunkBase64(input: string): string {
  const encoded = Buffer.from(input, 'utf8').toString('base64');
  const chunks = encoded.match(/.{1,76}/g);
  return chunks ? chunks.join('\r\n') : '';
}

class NativeSmtpClient {
  private socket: net.Socket | tls.TLSSocket;
  private buffer = '';

  constructor(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    this.socket.setTimeout(15000);
  }

  private readResponse(): Promise<string> {
    return new Promise((resolve, reject) => {
      const tryExtract = (): string | null => {
        const lines = this.buffer.split('\r\n');
        for (let i = 0; i < lines.length - 1; i += 1) {
          const line = lines[i] ?? '';
          if (line.length >= 4 && line[3] === ' ') {
            const full = lines.slice(0, i + 1).join('\r\n');
            this.buffer = lines.slice(i + 1).join('\r\n');
            return full;
          }
        }
        return null;
      };

      const existing = tryExtract();
      if (existing !== null) {
        resolve(existing);
        return;
      }

      const onData = (chunk: Buffer): void => {
        this.buffer += chunk.toString('utf8');
        const extracted = tryExtract();
        if (extracted !== null) {
          cleanup();
          resolve(extracted);
        }
      };

      const onError = (err: Error): void => {
        cleanup();
        reject(err);
      };

      const onTimeout = (): void => {
        cleanup();
        reject(new Error('SMTP timeout'));
      };

      const cleanup = (): void => {
        this.socket.off('data', onData);
        this.socket.off('error', onError);
        this.socket.off('timeout', onTimeout);
      };

      this.socket.on('data', onData);
      this.socket.on('error', onError);
      this.socket.on('timeout', onTimeout);
    });
  }

  async command(cmd: string, expectedCodes: number[]): Promise<boolean> {
    if (cmd !== '') {
      this.socket.write(`${cmd}\r\n`);
    }
    const response = await this.readResponse();
    const code = Number.parseInt(response.slice(0, 3), 10);
    return expectedCodes.includes(code);
  }

  async upgradeToTls(host: string): Promise<void> {
    this.socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
      const tlsSocket = tls.connect(
        {
          socket: this.socket,
          servername: host,
          rejectUnauthorized: true,
        },
        () => resolve(tlsSocket)
      );
      tlsSocket.once('error', reject);
    });
    this.socket.setTimeout(15000);
  }

  close(): void {
    this.socket.end();
  }
}

async function sendViaSmtp(
  to: string,
  subject: string,
  htmlBody: string,
  replyToEmail: string,
  replyToName: string
): Promise<boolean> {
  const host = SMTP_HOST.trim();
  const port = SMTP_PORT;
  const fromEmail = stripHeaderBreaks(MAIL_FROM_EMAIL);
  const fromName = stripHeaderBreaks(MAIL_FROM_NAME);

  if (!host || port <= 0 || !fromEmail || !to) {
    return false;
  }

  let client: NativeSmtpClient | null = null;

  try {
    const rawSocket = await new Promise<net.Socket | tls.TLSSocket>((resolve, reject) => {
      if (SMTP_ENCRYPTION === 'ssl') {
        const s = tls.connect({ host, port, servername: host, rejectUnauthorized: true }, () =>
          resolve(s)
        );
        s.once('error', reject);
      } else {
        const s = net.connect({ host, port }, () => resolve(s));
        s.once('error', reject);
      }
    });

    client = new NativeSmtpClient(rawSocket);

    if (!(await client.command('', [220]))) return false;
    if (!(await client.command('EHLO cromoforte.com.br', [250]))) return false;

    if (SMTP_ENCRYPTION === 'tls') {
      if (!(await client.command('STARTTLS', [220]))) return false;
      await client.upgradeToTls(host);
      if (!(await client.command('EHLO cromoforte.com.br', [250]))) return false;
    }

    if (SMTP_USER || SMTP_PASS) {
      if (!(await client.command('AUTH LOGIN', [334]))) return false;
      if (!(await client.command(Buffer.from(SMTP_USER, 'utf8').toString('base64'), [334]))) {
        return false;
      }
      if (!(await client.command(Buffer.from(SMTP_PASS, 'utf8').toString('base64'), [235]))) {
        return false;
      }
    }

    if (!(await client.command(`MAIL FROM:<${fromEmail}>`, [250]))) return false;
    if (!(await client.command(`RCPT TO:<${stripHeaderBreaks(to)}>`, [250, 251]))) return false;
    if (!(await client.command('DATA', [354]))) return false;

    const headers = [
      `Date: ${new Date().toUTCString()}`,
      `From: ${encodeMimeHeader(fromName)} <${fromEmail}>`,
      `To: <${stripHeaderBreaks(to)}>`,
      `Reply-To: ${encodeMimeHeader(replyToName)} <${stripHeaderBreaks(replyToEmail)}>`,
      `Subject: ${encodeMimeHeader(subject)}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      'X-Mailer: CROMOFORTE-TS-SMTP',
    ];

    const message = `${headers.join('\r\n')}\r\n\r\n${chunkBase64(htmlBody)}\r\n.`;
    if (!(await client.command(message, [250]))) return false;

    await client.command('QUIT', [221]).catch(() => false);
    return true;
  } catch (err) {
    console.error('CROMOFORTE SMTP error:', err instanceof Error ? err.message : err);
    return false;
  } finally {
    client?.close();
  }
}

function parseMultipartFormData(rawBody: string, boundary: string): QuoteRequestBody {
  const result: Record<string, string> = {};
  const parts = rawBody.split(`--${boundary}`);

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed || trimmed === '--') continue;

    const sepIdx = part.indexOf('\r\n\r\n');
    if (sepIdx === -1) continue;

    const headerSection = part.slice(0, sepIdx);
    const valueSection = part.slice(sepIdx + 4).replace(/\r\n$/, '');
    const nameMatch = headerSection.match(/name="([^"]+)"/);
    const fieldName = nameMatch?.[1];
    if (fieldName) {
      result[fieldName] = valueSection;
    }
  }

  return result as QuoteRequestBody;
}

function parseBodyByContentType(rawBody: string, contentType: string): QuoteRequestBody {
  const lowerType = contentType.toLowerCase();

  if (lowerType.includes('application/json')) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      return typeof parsed === 'object' && parsed !== null ? (parsed as QuoteRequestBody) : {};
    } catch {
      return {};
    }
  }

  if (lowerType.includes('multipart/form-data')) {
    const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2] ?? '';
    return boundary ? parseMultipartFormData(rawBody, boundary) : {};
  }

  const params = new URLSearchParams(rawBody);
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result as QuoteRequestBody;
}

async function readRawRequestBody(req: IncomingMessage, maxBytes = 64 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export async function parseRequestToQuoteBody(
  req: IncomingMessage & { body?: unknown }
): Promise<QuoteRequestBody> {
  const contentType = req.headers['content-type'] || '';

  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      return parseBodyByContentType(req.body, contentType);
    }
    if (Buffer.isBuffer(req.body)) {
      return parseBodyByContentType(req.body.toString('utf8'), contentType);
    }
    if (typeof req.body === 'object' && req.body !== null) {
      return req.body as QuoteRequestBody;
    }
  }

  const rawBody = await readRawRequestBody(req);
  return parseBodyByContentType(rawBody, contentType);
}

export async function handleEnviarOrcamento(
  body: QuoteRequestBody,
  cookieHeader: string | undefined
): Promise<QuoteResponse> {
  // 1. Validacao CSRF stateless via HMAC + cookie HttpOnly
  const csrfPosted = typeof body.csrf_token === 'string' ? body.csrf_token : '';
  if (!verifyCsrf(csrfPosted, cookieHeader)) {
    return {
      statusCode: 403,
      payload: {
        success: false,
        message:
          'Sessão expirada ou token de segurança inválido. Recarregue a página e tente novamente.',
      },
    };
  }

  // 2. Honeypot anti-spam
  const honeypot = typeof body.website_hp === 'string' ? body.website_hp.trim() : '';
  if (honeypot !== '') {
    return {
      statusCode: 200,
      payload: {
        success: true,
        message: 'Solicitação enviada com sucesso! Nossa equipe técnica retornará em breve.',
      },
    };
  }

  // 3. Rate limit stateless (intervalo minimo de 10s via cookie assinado)
  const nowSec = Math.floor(Date.now() / 1000);
  const lastSubmit = readRateLimitTimestamp(cookieHeader);
  if (lastSubmit > 0 && nowSec - lastSubmit < 10) {
    const wait = 10 - (nowSec - lastSubmit);
    return {
      statusCode: 429,
      payload: {
        success: false,
        message: `Aguarde ${wait} segundos antes de enviar outra solicitação.`,
      },
    };
  }

  // 4. Sanitizacao e validacao rigorosa
  const rawNome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
  const rawTelefone = typeof body.telefone === 'string' ? body.telefone.trim() : '';
  const rawServico = typeof body.servico === 'string' ? body.servico.trim() : '';
  const rawMensagem = typeof body.mensagem === 'string' ? body.mensagem.trim() : '';

  const errors: string[] = [];

  if (/[\r\n]/.test(rawNome)) {
    errors.push('O campo nome contém caracteres inválidos.');
  } else if (rawNome.length < 3 || rawNome.length > 120) {
    errors.push('Informe seu nome completo (entre 3 e 120 caracteres).');
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (/[\r\n]/.test(rawEmail) || !emailRegex.test(rawEmail)) {
    errors.push('Informe um endereço de e-mail válido.');
  }

  const telefoneDigits = rawTelefone.replace(/\D+/g, '');
  if (telefoneDigits.length < 10 || telefoneDigits.length > 11) {
    errors.push('Informe um número de telefone válido com DDD (10 ou 11 dígitos).');
  }

  const allowedServices = new Set<string>([
    ...SERVICOS_CROMOFORTE.map((s) => s.titulo),
    'Outro',
  ]);
  if (!allowedServices.has(rawServico)) {
    errors.push('Selecione um tipo de serviço válido.');
  }

  if (rawMensagem.length < 10 || rawMensagem.length > 3000) {
    errors.push('A mensagem deve ter entre 10 e 3000 caracteres.');
  }

  if (errors.length > 0) {
    return {
      statusCode: 422,
      payload: {
        success: false,
        message: errors[0] ?? 'Dados inválidos.',
        errors,
      },
    };
  }

  const telefoneFormatado =
    telefoneDigits.length === 11
      ? `(${telefoneDigits.slice(0, 2)}) ${telefoneDigits.slice(2, 7)}-${telefoneDigits.slice(7, 11)}`
      : `(${telefoneDigits.slice(0, 2)}) ${telefoneDigits.slice(2, 6)}-${telefoneDigits.slice(6, 10)}`;

  const safeNome = escapeHtml(rawNome);
  const safeEmail = escapeHtml(rawEmail);
  const safeTelefone = escapeHtml(telefoneFormatado);
  const safeServico = escapeHtml(rawServico);
  const safeMensagem = escapeHtml(rawMensagem).replaceAll('\n', '<br>');
  const dataHora = new Date().toLocaleString('pt-BR');
  const subject = `Novo Orçamento CROMOFORTE — ${rawServico}`;

  const htmlBody = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Novo Orçamento CROMOFORTE</title>
</head>
<body style="margin:0;padding:24px;background-color:#0b1121;font-family:Arial,Helvetica,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background-color:#1e293b;border:1px solid #334155;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background-color:#0f172a;border-bottom:2px solid #0ea5e9;">
        <h1 style="margin:0;font-size:20px;letter-spacing:1px;color:#f8fafc;">CROMO<span style="color:#0ea5e9;">FORTE</span></h1>
        <p style="margin:6px 0 0;font-size:13px;color:#94a3b8;">Nova solicitação de orçamento recebida pelo site</p>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="color:#94a3b8;width:140px;border-bottom:1px solid #334155;">Nome:</td>
            <td style="color:#f8fafc;font-weight:bold;border-bottom:1px solid #334155;">${safeNome}</td>
          </tr>
          <tr>
            <td style="color:#94a3b8;border-bottom:1px solid #334155;">E-mail:</td>
            <td style="color:#38bdf8;border-bottom:1px solid #334155;">${safeEmail}</td>
          </tr>
          <tr>
            <td style="color:#94a3b8;border-bottom:1px solid #334155;">Telefone:</td>
            <td style="color:#f8fafc;border-bottom:1px solid #334155;">${safeTelefone}</td>
          </tr>
          <tr>
            <td style="color:#94a3b8;border-bottom:1px solid #334155;">Serviço:</td>
            <td style="color:#0ea5e9;font-weight:bold;border-bottom:1px solid #334155;">${safeServico}</td>
          </tr>
          <tr>
            <td style="color:#94a3b8;vertical-align:top;">Mensagem:</td>
            <td style="color:#e2e8f0;line-height:1.6;">${safeMensagem}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background-color:#0f172a;border-top:1px solid #334155;font-size:12px;color:#94a3b8;">
        Enviado em ${escapeHtml(dataHora)} via formulário oficial CROMOFORTE.
      </td>
    </tr>
  </table>
</body>
</html>`;

  if (MAIL_DRIVER === 'smtp') {
    const sent = await sendViaSmtp(MAIL_TO_EMAIL, subject, htmlBody, rawEmail, rawNome);
    if (!sent) {
      return {
        statusCode: 500,
        payload: {
          success: false,
          message:
            'Não foi possível concluir o envio do e-mail no momento. Utilize nosso WhatsApp para atendimento imediato.',
        },
      };
    }
  } else {
    console.info(
      `[CROMOFORTE LOCAL MAIL] Para: ${MAIL_TO_EMAIL} | Assunto: ${subject} | Cliente: ${rawNome} <${rawEmail}> | Tel: ${telefoneFormatado}`
    );
  }

  const whatsappResumo = `Olá! Sou ${rawNome} e acabei de enviar uma solicitação de orçamento no site da CROMOFORTE para o serviço: ${rawServico}.`;
  const whatsappUrl = `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(whatsappResumo)}`;

  return {
    statusCode: 200,
    payload: {
      success: true,
      message: 'Solicitação enviada com sucesso! Nossa equipe técnica retornará em breve.',
      whatsapp_url: whatsappUrl,
    },
    newRateLimitTimestamp: nowSec,
  };
}

export async function handleEnviarOrcamentoHttp(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
): Promise<void> {
  const sendJson = (statusCode: number, payload: unknown): void => {
    const bodyStr = JSON.stringify(payload);
    res.writeHead(statusCode, {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': Buffer.byteLength(bodyStr, 'utf8'),
    });
    res.end(bodyStr);
  };

  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    sendJson(405, {
      success: false,
      message: 'Método não permitido. Utilize POST.',
    });
    return;
  }

  try {
    const parsedBody = await parseRequestToQuoteBody(req);
    const result = await handleEnviarOrcamento(parsedBody, req.headers.cookie);

    if (result.newRateLimitTimestamp !== undefined) {
      appendSetCookie(
        res,
        buildCookie(RATE_LIMIT_COOKIE_NAME, createRateLimitValue(result.newRateLimitTimestamp), 60)
      );
    }

    sendJson(result.statusCode, result.payload);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(413, {
        success: false,
        message: 'Conteúdo da solicitação excede o limite permitido.',
      });
      return;
    }
    console.error('CROMOFORTE quote endpoint error:', err);
    sendJson(500, {
      success: false,
      message: 'Erro interno ao processar sua solicitação.',
    });
  }
}
