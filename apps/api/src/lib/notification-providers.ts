import nodemailer from 'nodemailer';
import { config } from '../config';
export type Outcome = {
  status: 'ACCEPTED' | 'FAILED' | 'UNKNOWN' | 'CANCELLED' | 'SKIPPED';
  retryable?: boolean;
  providerId?: string;
};
export function smtp() {
  return nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    ...(config.SMTP_USER ? { auth: { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } } : {}),
  });
}
export async function sendTransactional(
  to: string,
  subject: string,
  body: string,
  link: string,
  lang: string
): Promise<Outcome> {
  try {
    const info = await smtp().sendMail({
      from: config.MAIL_FROM,
      to,
      subject,
      text: (lang === 'ar' ? '\u2067' : '\u2066') + body + '\u2069\n' + link,
    });
    return info.accepted.length
      ? { status: 'ACCEPTED', providerId: info.messageId }
      : { status: 'FAILED' };
  } catch (e) {
    const code = (e as { responseCode?: number }).responseCode;
    return code && code >= 400 && code < 600
      ? { status: 'FAILED', retryable: code < 500 }
      : { status: 'UNKNOWN' };
  }
}
export async function sendWhatsapp(
  to: string,
  name: string,
  lang: string,
  correlation: string,
  parameters: string[]
): Promise<Outcome> {
  const code =
    config.WHATSAPP_TEMPLATE_LANGUAGE.split('_')[0] === lang
      ? config.WHATSAPP_TEMPLATE_LANGUAGE
      : lang;
  const response = await fetch(
    `https://graph.facebook.com/${config.WHATSAPP_API_VERSION}/${config.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + config.WHATSAPP_ACCESS_TOKEN,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        biz_opaque_callback_data: correlation,
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name,
          language: { code },
          components: [
            {
              type: 'body',
              parameters: parameters.map((text) => ({
                type: 'text',
                text: text.replace(/\s+/g, ' ').trim().slice(0, 1000),
              })),
            },
          ],
        },
      }),
    }
  );
  if (response.status === 429) return { status: 'FAILED', retryable: true };
  if (!response.ok)
    return { status: response.status >= 500 || response.status === 408 ? 'UNKNOWN' : 'FAILED' };
  const payload = (await response.json()) as { messages?: { id?: string }[] };
  const id = payload.messages?.[0]?.id;
  return typeof id === 'string' && id
    ? { status: 'ACCEPTED', providerId: id }
    : { status: 'UNKNOWN' };
}
