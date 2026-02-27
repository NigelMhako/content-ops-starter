import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/prisma', () => {
  const prisma = {
    meal: { findMany: vi.fn() },
  };
  return { prisma };
});

describe('meal filtering integration', () => {
  it('filters meals by haversine radius and allergen exclusions', async () => {
    const { prisma } = await import('../src/prisma');
    const { listMeals } = await import('../src/services/meals');

    (prisma.meal.findMany as any).mockResolvedValue([
      {
        id: 'meal_near',
        title: 'Vegan Bowl',
        description: 'High protein vegan bowl',
        ingredients: ['chickpeas', 'quinoa'],
        allergens: ['CELERY'],
        photos: [],
        isActive: true,
        cookProfile: {
          userId: 'cook_1',
          displayName: 'Cook 1',
          lat: 51.5075,
          lng: -0.1277,
          verificationBadge: true,
        },
      },
      {
        id: 'meal_far',
        title: 'Nut curry',
        description: 'Contains nuts',
        ingredients: ['nut paste'],
        allergens: ['NUTS'],
        photos: [],
        isActive: true,
        cookProfile: {
          userId: 'cook_2',
          displayName: 'Cook 2',
          lat: 55.9533,
          lng: -3.1883,
          verificationBadge: true,
        },
      },
    ]);

    const results = await listMeals({
      lat: 51.5074,
      lng: -0.1278,
      radiusKm: 5,
      allergensExclude: ['NUTS'],
      dietary: ['vegan'],
    });

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('meal_near');
    expect(results[0].allergens).toEqual(['CELERY']);
  });
});
