import { prisma } from '../prisma';

type MealFilterInput = {
  lat?: number;
  lng?: number;
  radiusKm?: number;
  dietary?: string[];
  allergensExclude?: string[];
  priceMin?: number;
  priceMax?: number;
};

const toRadians = (deg: number): number => (deg * Math.PI) / 180;

export const haversineDistanceKm = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
};

export const listMeals = async (input: MealFilterInput) => {
  const meals = await prisma.meal.findMany({
    where: {
      isActive: true,
      pricePence: {
        gte: input.priceMin,
        lte: input.priceMax,
      },
      NOT: input.allergensExclude?.length ? { allergens: { hasSome: input.allergensExclude as any } } : undefined,
      cookProfile: {
        status: 'APPROVED',
      },
    },
    include: {
      cookProfile: {
        select: {
          userId: true,
          displayName: true,
          lat: true,
          lng: true,
          verificationBadge: true,
        },
      },
    },
  });

  const dietaryTerms = (input.dietary ?? []).map((term) => term.toLowerCase());

  const withDistance = meals.map((meal) => {
    const cookLat = Number(meal.cookProfile.lat);
    const cookLng = Number(meal.cookProfile.lng);
    const distanceKm =
      input.lat !== undefined && input.lng !== undefined
        ? haversineDistanceKm(input.lat, input.lng, cookLat, cookLng)
        : undefined;

    return {
      ...meal,
      distanceKm,
      allergens: meal.allergens,
      ingredients: meal.ingredients,
    };
  });

  return withDistance.filter((meal) => {
    if (input.radiusKm !== undefined && meal.distanceKm !== undefined && meal.distanceKm > input.radiusKm) {
      return false;
    }

    if (!dietaryTerms.length) {
      return true;
    }

    const haystack = `${meal.title} ${meal.description} ${meal.ingredients.join(' ')}`.toLowerCase();
    return dietaryTerms.every((term) => haystack.includes(term));
  });
};
