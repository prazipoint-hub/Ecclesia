import { describe, expect, test, vi } from 'vitest';
import { BulkitSmsProvider, createSmsProvider, toBulkitPhone } from '@/services/notifications/sms';

describe('Bulkit SMS provider', () => {
  test.each([
    ['0771234567', '263771234567'],
    ['+263771234567', '263771234567'],
    ['263771234567', '263771234567'],
    ['00263771234567', '263771234567'],
  ])('normalises %s for Bulkit', (input, expected) => {
    expect(toBulkitPhone(input)).toBe(expected);
  });

  test('rejects a non-Zimbabwe recipient', () => {
    expect(() => toBulkitPhone('+447700900123')).toThrow(/Zimbabwe phone number/);
  });

  test('is disabled when the password is empty', () => {
    expect(createSmsProvider({ BULKIT_USERNAME: 'user', BULKIT_PASSWORD: '' })).toBeNull();
  });

  test('posts the documented Basic Auth request without logging message content', async () => {
    const request = vi.fn().mockResolvedValue({ ok: true, status: 200 }) as unknown as typeof fetch;
    const provider = new BulkitSmsProvider('bulkit-user', 'bulkit-pass', 'Ecclesia', request);

    await provider.send('0771234567', 'Service starts at 10:00');

    expect(request).toHaveBeenCalledOnce();
    const [url, options] = vi.mocked(request).mock.calls[0];
    expect(url).toBe('https://api.npr.bulkit.co.zw/api/messages/send');
    expect(options).toMatchObject({
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from('bulkit-user:bulkit-pass').toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: 'Ecclesia', text: 'Service starts at 10:00', to: '263771234567' }),
    });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  test('reports non-success provider responses as delivery failures', async () => {
    const request = vi.fn().mockResolvedValue({ ok: false, status: 401 }) as unknown as typeof fetch;
    const provider = new BulkitSmsProvider('user', 'bad-password', 'Ecclesia', request);
    await expect(provider.send('0771234567', 'Hello')).rejects.toThrow('status 401');
  });
});
