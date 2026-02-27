import { z } from 'zod';

const roleSchema = z.enum(['customer', 'cook', 'admin']);
const cookStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);
const verificationDocumentTypeSchema = z.enum(['ID', 'HYGIENE_CERT', 'COUNCIL_REG']);
const verificationDocumentStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED']);
const currencySchema = z.literal('GBP');
const allergenSchema = z.enum([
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
]);
const deliveryModeSchema = z.enum(['DELIVERY', 'PICKUP']);
const orderStatusSchema = z.enum(['CREATED', 'PAID', 'ACCEPTED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED']);

export const userSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(7),
  passwordHash: z.string().min(30),
  roles: z.array(roleSchema).min(1),
  createdAt: z.date(),
});

export const cookProfileSchema = z.object({
  userId: z.string().min(1),
  displayName: z.string().min(2),
  bio: z.string().min(10),
  addressText: z.string().min(5),
  lat: z.coerce.number().gte(-90).lte(90),
  lng: z.coerce.number().gte(-180).lte(180),
  status: cookStatusSchema,
  verificationBadge: z.boolean(),
  verificationBadgeAt: z.date().optional(),
  verificationBadgeNote: z.string().optional(),
  createdAt: z.date(),
});

export const verificationDocumentSchema = z.object({
  cookProfileId: z.string().min(1),
  type: verificationDocumentTypeSchema,
  url: z.string().url().startsWith('https://'),
  status: verificationDocumentStatusSchema,
  reviewedByAdminId: z.string().min(1).optional(),
  reviewedAt: z.date().optional(),
});

export const mealSchema = z.object({
  cookProfileId: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(5),
  pricePence: z.number().int().positive(),
  currency: currencySchema,
  ingredients: z.array(z.string().min(1)).min(1),
  allergens: z.array(allergenSchema).length(14),
  photos: z.array(z.string().url().startsWith('https://')),
  isActive: z.boolean(),
});

export const availabilitySchema = z.object({
  cookProfileId: z.string().min(1),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

export const orderSchema = z.object({
  id: z.string().min(1),
  customerId: z.string().min(1),
  cookProfileId: z.string().min(1),
  status: orderStatusSchema,
  totalPence: z.number().int().nonnegative(),
  platformFeePence: z.number().int().nonnegative(),
  stripePaymentIntentId: z.string().optional(),
  deliveryMode: deliveryModeSchema,
  createdAt: z.date(),
});

export const orderItemSchema = z.object({
  orderId: z.string().min(1),
  mealId: z.string().min(1),
  qty: z.number().int().positive(),
  unitPricePence: z.number().int().nonnegative(),
});

export const reviewSchema = z.object({
  orderId: z.string().min(1),
  customerId: z.string().min(1),
  cookProfileId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

export const messageSchema = z.object({
  orderId: z.string().min(1),
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
  body: z.string().min(1),
  createdAt: z.date(),
});

export const auditLogSchema = z.object({
  actorUserId: z.string().min(1),
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  metadata: z.record(z.unknown()).optional(),
  createdAt: z.date(),
});

export const createMealInputSchema = mealSchema.omit({ cookProfileId: true, currency: true, isActive: true });

export type AppUserRole = z.infer<typeof roleSchema>;


export const registerSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(7),
  password: z.string().min(8),
  roles: z.array(roleSchema).min(1).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});


const allAllergens = [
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
] as const;

export const mealsQuerySchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radiusKm: z.coerce.number().positive().optional(),
  dietary: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((x) => x.trim()).filter(Boolean) : [])),
  allergensExclude: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((x) => x.trim().toUpperCase()) : []))
    .refine((vals) => vals.every((v) => allAllergens.includes(v as any)), 'Invalid allergen code'),
  priceMin: z.coerce.number().int().nonnegative().optional(),
  priceMax: z.coerce.number().int().nonnegative().optional(),
});

export const createOrderSchema = z.object({
  cookProfileId: z.string().min(1),
  deliveryMode: z.enum(['DELIVERY', 'PICKUP']),
  items: z.array(z.object({ mealId: z.string().min(1), qty: z.number().int().positive() })).min(1),
});


export const updateMealSchema = z.object({
  title: z.string().min(3).optional(),
  description: z.string().min(5).optional(),
  pricePence: z.number().int().positive().optional(),
  ingredients: z.array(z.string().min(1)).min(1).optional(),
  allergens: z.array(allergenSchema).length(14).optional(),
  photos: z.array(z.string().url().startsWith('https://')).optional(),
  isActive: z.boolean().optional(),
});

export const createAvailabilitySchema = availabilitySchema.omit({ cookProfileId: true });

export const updateAvailabilitySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['ACCEPTED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED']),
});


export const adminCookQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
});

export const rejectCookSchema = z.object({
  reason: z.string().min(3),
});

export const adminAuditLogQuerySchema = z.object({
  entityType: z.string().min(1).optional(),
  actorUserId: z.string().min(1).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});


export const imageSignatureRequestSchema = z.object({
  type: z.enum(['meal-photo', 'verification-document']),
});


export const idParamSchema = z.object({ id: z.string().min(1) });
export const cookIdParamSchema = z.object({ id: z.string().min(1) });
export const orderIdParamSchema = z.object({ id: z.string().min(1) });
export const messageCreateSchema = z.object({ body: z.string().min(1) });
export const pushTokenSchema = z.object({ pushToken: z.string().min(10) });
