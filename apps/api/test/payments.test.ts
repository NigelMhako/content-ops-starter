import { describe, expect, it } from 'vitest';

import { computePlatformFeePence } from '../src/services/payments';

describe('payments helpers', () => {
  it('computes platform fee from configurable percent', () => {
    expect(computePlatformFeePence(10000, 0.12)).toBe(1200);
  });
});
