import { logger } from '@/config/logger';

export interface SmsProvider {
  send(to: string, text: string): Promise<void>;
}

const BULKIT_URL = 'https://api.npr.bulkit.co.zw/api/messages/send';
const BULKIT_TIMEOUT_MS = 10_000;

/** Convert common Zimbabwe mobile formats to Bulkit's 263XXXXXXXXX format. */
export function toBulkitPhone(value: string): string {
  const digits = value.trim().replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^00/, '');
  const local = digits.startsWith('263') ? `0${digits.slice(3)}` : digits;
  if (!/^0\d{9}$/.test(local)) throw new Error('SMS recipient must be a valid Zimbabwe phone number');
  return `263${local.slice(1)}`;
}

export class BulkitSmsProvider implements SmsProvider {
  constructor(
    private readonly username: string,
    private readonly password: string,
    private readonly senderId: string,
    private readonly request: typeof fetch = fetch
  ) {}

  async send(to: string, text: string): Promise<void> {
    const recipient = toBulkitPhone(to);
    const response = await this.request(BULKIT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: this.senderId, text, to: recipient }),
      signal: AbortSignal.timeout(BULKIT_TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`Bulkit SMS request failed with status ${response.status}`);
    logger.info({ to: recipient }, 'SMS accepted by Bulkit');
  }
}

export function createSmsProvider(_env: NodeJS.ProcessEnv = process.env): SmsProvider | null {
  const password = _env.BULKIT_PASSWORD?.trim();
  if (!password) return null;
  return new BulkitSmsProvider(
    _env.BULKIT_USERNAME?.trim() || 'prazipoint@gmail.com',
    password,
    _env.BULKIT_SENDER_ID?.trim() || 'PraziPoint'
  );
}
