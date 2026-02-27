import { describe, expect, it } from 'vitest';

import { adminAuditLogQuerySchema, adminCookQuerySchema, rejectCookSchema } from '../src/validators';

describe('admin endpoint validators', () => {
  it('parses cook status query filter', () => {
    const parsed = adminCookQuerySchema.safeParse({ status: 'PENDING' });
    expect(parsed.success).toBe(true);
  });

  it('requires reject reason', () => {
    const parsed = rejectCookSchema.safeParse({ reason: 'Missing hygiene certificate' });
    expect(parsed.success).toBe(true);
  });

  it('parses audit log filters', () => {
    const parsed = adminAuditLogQuerySchema.safeParse({
      entityType: 'Order',
      actorUserId: 'user_1',
      dateFrom: '2025-01-01',
      dateTo: '2025-12-31',
    });
    expect(parsed.success).toBe(true);
  });
});
