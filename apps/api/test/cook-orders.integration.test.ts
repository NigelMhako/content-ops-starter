import { describe, expect, it } from 'vitest';

import { canTransitionOrder } from '../src/services/orderStatus';

describe('cook order status transitions', () => {
  it('allows only valid forward transitions', () => {
    expect(canTransitionOrder('CREATED', 'PAID')).toBe(true);
    expect(canTransitionOrder('PAID', 'ACCEPTED')).toBe(true);
    expect(canTransitionOrder('ACCEPTED', 'PREPARING')).toBe(true);
    expect(canTransitionOrder('READY', 'COMPLETED')).toBe(true);
  });

  it('rejects invalid transitions', () => {
    expect(canTransitionOrder('CREATED', 'COMPLETED')).toBe(false);
    expect(canTransitionOrder('COMPLETED', 'CANCELLED')).toBe(false);
  });
});
