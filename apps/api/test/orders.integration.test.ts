import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/prisma', () => {
  const prisma = {
    meal: { findMany: vi.fn() },
    order: { create: vi.fn() },
  };
  return { prisma };
});

describe('order creation integration', () => {
  it('creates order and order items from cart submission', async () => {
    const { prisma } = await import('../src/prisma');
    const { createOrderFromCart } = await import('../src/services/orders');

    (prisma.meal.findMany as any).mockResolvedValue([
      { id: 'm1', cookProfileId: 'cook_1', pricePence: 1200 },
      { id: 'm2', cookProfileId: 'cook_1', pricePence: 800 },
    ]);

    (prisma.order.create as any).mockImplementation(async ({ data }: any) => ({
      id: 'order_1',
      ...data,
      items: data.items.create,
    }));

    const paymentsService = {
      createPaymentIntent: async () => ({ id: 'pi_123', clientSecret: 'cs_123', status: 'requires_payment_method' }),
    } as any;

    const created = await createOrderFromCart('customer_1', {
      cookProfileId: 'cook_1',
      deliveryMode: 'DELIVERY',
      items: [
        { mealId: 'm1', qty: 1 },
        { mealId: 'm2', qty: 2 },
      ],
    }, paymentsService);

    expect(created.totalPence).toBe(2800);
    expect(created.platformFeePence).toBe(336);
    expect(created.stripePaymentIntentId).toBe('pi_123');
    expect(created.items).toHaveLength(2);
  });
});
