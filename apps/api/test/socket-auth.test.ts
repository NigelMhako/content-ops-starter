import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/content_ops';
  process.env.JWT_ACCESS_SECRET = 'a'.repeat(32);
  process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
  process.env.JWT_ACCESS_TTL = '15m';
  process.env.JWT_REFRESH_TTL = '30d';
  process.env.PLATFORM_FEE_PERCENT = '0.12';
  process.env.STRIPE_SECRET_KEY = 'sk_test_123';
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_123';
  process.env.STRIPE_CONNECT_CLIENT_ID = 'ca_123';
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  process.env.CLOUDINARY_API_KEY = 'key123';
  process.env.CLOUDINARY_API_SECRET = 'secret123';
});

describe('socket auth guards', () => {
  it('authenticates valid access token', async () => {
    const { signAccessToken } = await import('../src/auth');
    const { authenticateSocketToken } = await import('../src/services/socketAuth');

    const token = signAccessToken('user_1', ['customer']);
    const user = authenticateSocketToken(token);

    expect(user.id).toBe('user_1');
    expect(user.roles).toEqual(['customer']);
  });

  it('enforces order access rules', async () => {
    const { canAccessOrder } = await import('../src/services/socketAuth');

    expect(
      canAccessOrder({
        requesterId: 'customer_1',
        requesterRoles: ['customer'],
        customerId: 'customer_1',
        cookProfileId: 'cook_1',
      }),
    ).toBe(true);

    expect(
      canAccessOrder({
        requesterId: 'cook_1',
        requesterRoles: ['cook'],
        customerId: 'customer_1',
        cookProfileId: 'cook_1',
      }),
    ).toBe(true);

    expect(
      canAccessOrder({
        requesterId: 'other',
        requesterRoles: ['customer'],
        customerId: 'customer_1',
        cookProfileId: 'cook_1',
      }),
    ).toBe(false);
  });
});
