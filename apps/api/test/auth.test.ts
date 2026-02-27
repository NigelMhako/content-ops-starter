import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/content_ops';
  process.env.JWT_ACCESS_SECRET = 'a'.repeat(32);
  process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
  process.env.JWT_ACCESS_TTL = '15m';
  process.env.JWT_REFRESH_TTL = '30d';
  process.env.STRIPE_SECRET_KEY = 'sk_test_123';
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_123';
  process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_123';
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  process.env.CLOUDINARY_API_KEY = 'key123';
  process.env.CLOUDINARY_API_SECRET = 'secret123';
});

describe('auth helpers', () => {
  it('hashes and verifies passwords', async () => {
    const { hashPassword, verifyPassword } = await import('../src/auth');
    const hash = await hashPassword('secret-password');

    const ok = await verifyPassword('secret-password', hash);
    expect(ok).toBe(true);
  });

  it('signs and verifies access/refresh JWTs', async () => {
    const { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } = await import(
      '../src/auth'
    );

    const accessToken = signAccessToken('user_1', ['customer']);
    const refreshToken = signRefreshToken('user_1', ['customer', 'cook']);

    const accessPayload = verifyAccessToken(accessToken);
    const refreshPayload = verifyRefreshToken(refreshToken);

    expect(accessPayload.sub).toBe('user_1');
    expect(accessPayload.type).toBe('access');
    expect(refreshPayload.roles).toEqual(['customer', 'cook']);
    expect(refreshPayload.type).toBe('refresh');
  });
});
