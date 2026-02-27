import { describe, expect, it } from 'vitest';

import { cookProfileSchema, mealSchema, reviewSchema } from '../src/validators';

describe('validators', () => {
  it('validates meal payloads with UK allergens enum', () => {
    const parsed = mealSchema.safeParse({
      cookProfileId: 'ckn1234567890123456789012',
      title: 'Chicken Pie',
      description: 'Freshly made chicken pie.',
      pricePence: 1299,
      currency: 'GBP',
      ingredients: ['Chicken', 'Pastry'],
      allergens: [
        'CELERY',
        'CEREALS_CONTAINING_GLUTEN',
        'CRUSTACEANS',
        'EGGS',
        'FISH',
        'LUPIN',
        'MILK',
        'MOLLUSCS',
        'MUSTARD',
        'NUTS',
        'PEANUTS',
        'SESAME',
        'SOYBEANS',
        'SULPHUR_DIOXIDE_AND_SULPHITES',
      ],
      photos: ['https://cdn.example.com/meal.jpg'],
      isActive: true,
    });

    expect(parsed.success).toBe(true);
  });

  it('rejects invalid review ratings', () => {
    const parsed = reviewSchema.safeParse({
      orderId: 'ckn1234567890123456789012',
      customerId: 'ckn1234567890123456789013',
      cookProfileId: 'ckn1234567890123456789014',
      rating: 6,
      comment: 'Nice food',
    });

    expect(parsed.success).toBe(false);
  });

  it('validates cook profile approval states', () => {
    const parsed = cookProfileSchema.safeParse({
      userId: 'ckn1234567890123456789012',
      displayName: 'Chef Amy',
      bio: 'Experienced home chef with food hygiene certificate.',
      addressText: '10 High Street, London',
      lat: 51.5074,
      lng: -0.1278,
      status: 'APPROVED',
      verificationBadge: true,
      createdAt: new Date(),
    });

    expect(parsed.success).toBe(true);
  });
});
