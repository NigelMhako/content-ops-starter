import { describe, expect, it } from 'vitest';

import { envSchema } from '../src/env';

describe('envSchema', () => {
  it('validates expected environment variables', () => {
    const parsed = envSchema.safeParse({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/content_ops',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
      STRIPE_SECRET_KEY: 'sk_test_123',
      STRIPE_PUBLISHABLE_KEY: 'pk_test_123',
      STRIPE_WEBHOOK_SECRET: 'whsec_123',
      STRIPE_CONNECT_CLIENT_ID: 'ca_123',
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key123',
      CLOUDINARY_API_SECRET: 'secret123',
    });

    expect(parsed.success).toBe(true);
  });
});
