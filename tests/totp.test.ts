import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, hotp, verifyTotp } from '@/lib/totp';

// RFC 4226 / 6238 test secret "12345678901234567890"
const secret = base32Encode(Buffer.from('12345678901234567890'));

describe('totp', () => {
  it('round-trips base32', () => {
    expect(base32Decode(secret).toString()).toBe('12345678901234567890');
  });
  it('matches RFC 4226 HOTP vectors', () => {
    expect(hotp(secret, 0)).toBe('755224');
    expect(hotp(secret, 1)).toBe('287082');
    expect(hotp(secret, 9)).toBe('520489');
  });
  it('matches RFC 6238 TOTP vector (SHA-1, T=59s)', () => {
    // RFC uses 8 digits: 94287082 → last 6 digits
    expect(verifyTotp(secret, '287082', 59_000)).toBe(true);
    expect(verifyTotp(secret, '000000', 59_000)).toBe(false);
    expect(verifyTotp(secret, 'abc', 59_000)).toBe(false);
  });
});
