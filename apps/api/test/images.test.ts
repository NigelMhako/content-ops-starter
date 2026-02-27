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

describe('cloudinary image service', () => {
  it('creates restricted verification-document signatures', async () => {
    const { cloudinaryImageService } = await import('../src/services/images');

    const signed = cloudinaryImageService.signUpload({
      type: 'verification-document',
      userId: 'cook_1',
    });

    expect(signed.cloudName).toBe('demo');
    expect(signed.apiKey).toBe('key123');
    expect(signed.folder).toBe('verification/private');
    expect(signed.tags).toContain('private');
    expect(signed.signature).toHaveLength(40);
  });
});
