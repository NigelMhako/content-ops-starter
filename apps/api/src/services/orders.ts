import { env } from '../env';
import { prisma } from '../prisma';
import { computePlatformFeePence, type PaymentsService } from './payments';

type CreateOrderInput = {
  cookProfileId: string;
  deliveryMode: 'DELIVERY' | 'PICKUP';
  items: Array<{ mealId: string; qty: number }>;
};

export const createOrderFromCart = async (
  customerId: string,
  input: CreateOrderInput,
  paymentsService: PaymentsService,
) => {
  const mealIds = input.items.map((item) => item.mealId);
  const meals = await prisma.meal.findMany({ where: { id: { in: mealIds }, isActive: true } });

  if (meals.length !== input.items.length) {
    throw new Error('One or more meals are invalid or inactive');
  }

  const mealById = new Map(meals.map((meal) => [meal.id, meal]));

  let totalPence = 0;
  const orderItems = input.items.map((item) => {
    const meal = mealById.get(item.mealId);

    if (!meal) {
      throw new Error('Meal not found');
    }

    if (meal.cookProfileId !== input.cookProfileId) {
      throw new Error('All meals in an order must belong to the same cook profile');
    }

    totalPence += meal.pricePence * item.qty;

    return {
      mealId: item.mealId,
      qty: item.qty,
      unitPricePence: meal.pricePence,
    };
  });

  const platformFeePence = computePlatformFeePence(totalPence, env.PLATFORM_FEE_PERCENT);

  const paymentIntent = await paymentsService.createPaymentIntent({
    amountPence: totalPence,
    currency: 'gbp',
    metadata: {
      customerId,
      cookProfileId: input.cookProfileId,
    },
  });

  const order = await prisma.order.create({
    data: {
      customerId,
      cookProfileId: input.cookProfileId,
      status: 'CREATED',
      totalPence,
      platformFeePence,
      stripePaymentIntentId: paymentIntent.id,
      deliveryMode: input.deliveryMode,
      items: {
        create: orderItems,
      },
    },
    include: {
      items: true,
    },
  });

  return {
    ...order,
    payment: {
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.clientSecret,
      status: paymentIntent.status,
    },
  };
};
