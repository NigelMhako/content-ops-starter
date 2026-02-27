import { createHash } from 'crypto';

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import rateLimit from 'express-rate-limit';

import {
  appRoleToPrismaRole,
  hashPassword,
  prismaRoleToAppRole,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from './auth';
import { requireApprovedCook, requireAuth, requireRoles } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { requestLogger } from './middleware/logger';
import { validate } from './middleware/validate';
import { prisma } from './prisma';
import { listMeals } from './services/meals';
import { createOrderFromCart } from './services/orders';
import { stripePaymentsService } from './services/stripePaymentsService';
import { cloudinaryImageService } from './services/images';
import { canTransitionOrder } from './services/orderStatus';
import { authenticateSocketToken, canAccessOrder, parseBearerToken } from './services/socketAuth';
import {
  createAvailabilitySchema,
  createMealInputSchema,
  createOrderSchema,
  loginSchema,
  mealsQuerySchema,
  refreshSchema,
  registerSchema,
  updateAvailabilitySchema,
  updateMealSchema,
  updateOrderStatusSchema,
  adminCookQuerySchema,
  rejectCookSchema,
  adminAuditLogQuerySchema,
  imageSignatureRequestSchema,
  orderIdParamSchema,
  messageCreateSchema,
  pushTokenSchema,
} from './validators';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

io.use((socket, next) => {
  try {
    const raw = (socket.handshake.auth?.token as string | undefined) ?? parseBearerToken(socket.handshake.headers.authorization);
    const token = raw?.startsWith('Bearer ') ? raw.slice(7) : raw;
    const user = authenticateSocketToken(token);
    (socket.data as { user?: { id: string; roles: string[] } }).user = user;
    next();
  } catch (error) {
    next(error as Error);
  }
});

io.on('connection', async (socket) => {
  const user = (socket.data as { user: { id: string; roles: string[] } }).user;
  socket.join(`user:${user.id}`);

  socket.on('order:join', async ({ orderId }: { orderId: string }) => {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return;
    if (canAccessOrder({ requesterId: user.id, requesterRoles: user.roles as any, customerId: order.customerId, cookProfileId: order.cookProfileId })) {
      socket.join(`order:${orderId}`);
    }
  });
});


const authRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const webhookRateLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false });

app.use(requestLogger);
app.post('/webhooks/stripe', webhookRateLimiter, express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.header('stripe-signature');
  if (!signature) {
    res.status(400).send('Missing stripe-signature header');
    return;
  }

  try {
    const event = stripePaymentsService.constructWebhookEvent(req.body as Buffer, signature);

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object as { id: string };
      const order = await prisma.order.findFirst({ where: { stripePaymentIntentId: intent.id } });

      if (order && canTransitionOrder(order.status, 'PAID')) {
        const updatedOrder = await prisma.order.update({ where: { id: order.id }, data: { status: 'PAID' } });
        io.to(`order:${order.id}`).emit('order.statusChanged', { orderId: order.id, status: updatedOrder.status });
        await prisma.auditLog.create({
          data: {
            actorUserId: order.customerId,
            action: 'ORDER_PAYMENT_SUCCEEDED',
            entityType: 'Order',
            entityId: order.id,
            metadata: { from: order.status, to: 'PAID', paymentIntentId: intent.id },
          },
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    res.status(400).send(`Webhook Error: ${(error as Error).message}`);
  }
});

app.use(express.json());

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});


app.post('/images/signature', requireAuth, async (req, res) => {
  const parsed = imageSignatureRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const signed = cloudinaryImageService.signUpload({
    type: parsed.data.type,
    userId: req.authUser!.id,
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'IMAGE_UPLOAD_SIGNATURE_ISSUED',
      entityType: 'ImageUpload',
      entityId: parsed.data.type,
      metadata: { folder: signed.folder, tags: signed.tags },
    },
  });

  res.json(signed);
});
app.get('/meals', async (req, res) => {
  const parsed = mealsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const meals = await listMeals(parsed.data);
  res.json(meals);
});

app.get('/cooks/:id', async (req, res) => {
  const cook = await prisma.cookProfile.findUnique({
    where: { userId: req.params.id },
    select: {
      userId: true,
      displayName: true,
      bio: true,
      status: true,
      verificationBadge: true,
      verificationBadgeAt: true,
      createdAt: true,
    },
  });

  if (!cook || cook.status !== 'APPROVED') {
    res.status(404).json({ error: 'Cook not found' });
    return;
  }

  const ratings = await prisma.review.aggregate({
    where: { cookProfileId: cook.userId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  res.json({
    ...cook,
    ratingsSummary: {
      averageRating: ratings._avg.rating ?? null,
      totalRatings: ratings._count.rating,
    },
  });
});



app.get('/admin/cooks', requireAuth, requireRoles('admin'), async (req, res) => {
  const parsed = adminCookQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const cooks = await prisma.cookProfile.findMany({
    where: parsed.data.status ? { status: parsed.data.status } : undefined,
    select: {
      userId: true,
      displayName: true,
      status: true,
      verificationBadge: true,
      createdAt: true,
      user: { select: { email: true, phone: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ADMIN_COOKS_LIST_VIEWED',
      entityType: 'CookProfile',
      entityId: parsed.data.status ?? 'ALL',
      metadata: parsed.data,
    },
  });

  res.json(cooks);
});

app.get('/admin/cooks/:id', requireAuth, requireRoles('admin'), async (req, res) => {
  const cook = await prisma.cookProfile.findUnique({
    where: { userId: req.params.id },
    include: {
      user: { select: { id: true, email: true, phone: true, roles: true } },
      verificationDocuments: {
        select: {
          id: true,
          type: true,
          url: true,
          status: true,
          reviewedByAdminId: true,
          reviewedAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!cook) {
    res.status(404).json({ error: 'Cook not found' });
    return;
  }

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ADMIN_COOK_VIEWED',
      entityType: 'CookProfile',
      entityId: cook.userId,
    },
  });

  res.json(cook);
});

app.post('/admin/cooks/:id/approve', requireAuth, requireRoles('admin'), async (req, res) => {
  const cook = await prisma.cookProfile.findUnique({ where: { userId: req.params.id } });
  if (!cook) {
    res.status(404).json({ error: 'Cook not found' });
    return;
  }

  const updated = await prisma.cookProfile.update({
    where: { userId: req.params.id },
    data: {
      status: 'APPROVED',
      verificationBadge: true,
      verificationBadgeAt: new Date(),
      verificationBadgeNote: null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ADMIN_COOK_APPROVED',
      entityType: 'CookProfile',
      entityId: updated.userId,
      metadata: { from: cook.status, to: 'APPROVED' },
    },
  });

  res.json(updated);
});

app.post('/admin/cooks/:id/reject', requireAuth, requireRoles('admin'), async (req, res) => {
  const parsed = rejectCookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const cook = await prisma.cookProfile.findUnique({ where: { userId: req.params.id } });
  if (!cook) {
    res.status(404).json({ error: 'Cook not found' });
    return;
  }

  const updated = await prisma.cookProfile.update({
    where: { userId: req.params.id },
    data: {
      status: 'REJECTED',
      verificationBadge: false,
      verificationBadgeNote: parsed.data.reason,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ADMIN_COOK_REJECTED',
      entityType: 'CookProfile',
      entityId: updated.userId,
      metadata: { from: cook.status, to: 'REJECTED', reason: parsed.data.reason },
    },
  });

  res.json(updated);
});

app.get('/admin/audit-logs', requireAuth, requireRoles('admin'), async (req, res) => {
  const parsed = adminAuditLogQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const logs = await prisma.auditLog.findMany({
    where: {
      entityType: parsed.data.entityType,
      actorUserId: parsed.data.actorUserId,
      createdAt:
        parsed.data.dateFrom || parsed.data.dateTo
          ? {
              gte: parsed.data.dateFrom,
              lte: parsed.data.dateTo,
            }
          : undefined,
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ADMIN_AUDIT_LOGS_VIEWED',
      entityType: 'AuditLog',
      entityId: 'query',
      metadata: parsed.data,
    },
  });

  res.json(logs);
});
app.post('/payments/connect/account', requireAuth, requireRoles('cook', 'admin'), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.authUser!.id } });
  const account = await stripePaymentsService.createConnectAccount({ email: user?.email });

  await prisma.cookProfile.update({
    where: { userId: req.authUser!.id },
    data: { stripeConnectAccountId: account.id },
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'COOK_STRIPE_CONNECT_ACCOUNT_CREATED',
      entityType: 'CookProfile',
      entityId: req.authUser!.id,
      metadata: { stripeAccountId: account.id },
    },
  });

  res.status(201).json({ accountId: account.id });
});

app.get('/payments/connect/onboarding-link', requireAuth, requireRoles('cook', 'admin'), async (req, res) => {
  const cook = await prisma.cookProfile.findUnique({ where: { userId: req.authUser!.id } });
  if (!cook?.stripeConnectAccountId) {
    res.status(400).json({ error: 'Stripe Connect account not found for cook' });
    return;
  }

  const origin = `${req.protocol}://${req.get('host')}`;
  const link = await stripePaymentsService.createAccountOnboardingLink({
    accountId: cook.stripeConnectAccountId,
    refreshUrl: `${origin}/payments/connect/onboarding-link`,
    returnUrl: `${origin}/me`,
  });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'COOK_STRIPE_ONBOARDING_LINK_CREATED',
      entityType: 'CookProfile',
      entityId: req.authUser!.id,
      metadata: { stripeAccountId: cook.stripeConnectAccountId },
    },
  });

  res.json({ url: link.url });
});

app.post('/auth/register', authRateLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const roles = (parsed.data.roles ?? ['customer']).map(appRoleToPrismaRole);
  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        phone: parsed.data.phone,
        passwordHash,
        roles,
      },
    });

    const appRoles = user.roles.map(prismaRoleToAppRole);
    const accessToken = signAccessToken(user.id, appRoles);
    const refreshToken = signRefreshToken(user.id, appRoles);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    res.status(201).json({
      user: { id: user.id, email: user.email, phone: user.phone, roles: appRoles },
      accessToken,
      refreshToken,
    });
  } catch {
    res.status(409).json({ error: 'Email or phone already exists' });
  }
});

app.post('/auth/login', authRateLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const appRoles = user.roles.map(prismaRoleToAppRole);
  const accessToken = signAccessToken(user.id, appRoles);
  const refreshToken = signRefreshToken(user.id, appRoles);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  res.json({
    user: { id: user.id, email: user.email, phone: user.phone, roles: appRoles },
    accessToken,
    refreshToken,
  });
});

app.post('/auth/refresh', authRateLimiter, async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const payload = verifyRefreshToken(parsed.data.refreshToken);

    if (payload.type !== 'refresh') {
      res.status(401).json({ error: 'Invalid token type' });
      return;
    }

    const storedToken = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(parsed.data.refreshToken) },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      res.status(401).json({ error: 'Refresh token expired or revoked' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      res.status(401).json({ error: 'User not found' });
      return;
    }

    await prisma.refreshToken.delete({ where: { tokenHash: hashToken(parsed.data.refreshToken) } });

    const appRoles = user.roles.map(prismaRoleToAppRole);
    const accessToken = signAccessToken(user.id, appRoles);
    const refreshToken = signRefreshToken(user.id, appRoles);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    res.json({ accessToken, refreshToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

app.post('/auth/logout', authRateLimiter, async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(parsed.data.refreshToken) } });
  res.status(204).send();
});

app.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.authUser!.id } });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({
    id: user.id,
    email: user.email,
    phone: user.phone,
    roles: user.roles.map(prismaRoleToAppRole),
  });
});

app.post('/orders', requireAuth, requireRoles('customer', 'admin'), async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  try {
    const order = await createOrderFromCart(req.authUser!.id, parsed.data, stripePaymentsService);
    res.status(201).json(order);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

app.get('/orders/:id', requireAuth, async (req, res) => {
  const order = await prisma.order.findUnique({
    where: { id: req.params.id },
    include: {
      items: {
        include: { meal: { select: { title: true, allergens: true, ingredients: true } } },
      },
    },
  });

  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  if (order.customerId !== req.authUser!.id && !req.authUser!.roles.includes('admin')) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  res.json(order);
});

app.get('/orders', requireAuth, requireRoles('customer', 'admin'), async (req, res) => {
  const orders = await prisma.order.findMany({
    where: req.authUser!.roles.includes('admin') ? undefined : { customerId: req.authUser!.id },
    include: {
      items: {
        include: { meal: { select: { title: true, allergens: true, ingredients: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(orders);
});

app.get('/orders/:id/messages', requireAuth, validate(orderIdParamSchema, 'params'), async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  if (!canAccessOrder({ requesterId: req.authUser!.id, requesterRoles: req.authUser!.roles, customerId: order.customerId, cookProfileId: order.cookProfileId })) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const messages = await prisma.message.findMany({
    where: { orderId: req.params.id },
    orderBy: { createdAt: 'asc' },
  });

  res.json(messages);
});

app.post('/orders/:id/messages', requireAuth, validate(orderIdParamSchema, 'params'), validate(messageCreateSchema), async (req, res) => {
  const body = req.body.body.trim();

  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  if (!canAccessOrder({ requesterId: req.authUser!.id, requesterRoles: req.authUser!.roles, customerId: order.customerId, cookProfileId: order.cookProfileId })) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  const toUserId = req.authUser!.id === order.customerId ? order.cookProfileId : order.customerId;
  const message = await prisma.message.create({
    data: {
      orderId: req.params.id,
      fromUserId: req.authUser!.id,
      toUserId,
      body,
    },
  });

  io.to(`order:${req.params.id}`).emit('message.new', message);
  io.to(`user:${toUserId}`).emit('message.new', message);

  res.status(201).json(message);
});

app.post('/users/push-token', requireAuth, validate(pushTokenSchema), async (req, res) => {
  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'PUSH_TOKEN_CAPTURED',
      entityType: 'User',
      entityId: req.authUser!.id,
      metadata: { pushToken: req.body.pushToken },
    },
  });

  res.status(202).json({ accepted: true });
});

app.post('/cook/meals', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const parsed = createMealInputSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const meal = await prisma.meal.create({
    data: {
      cookProfileId: req.authUser!.id,
      currency: 'GBP',
      isActive: true,
      ...parsed.data,
    },
  });

  res.status(201).json({ ...meal, allergens: meal.allergens, ingredients: meal.ingredients });
});

app.put('/cook/meals/:id', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const parsed = updateMealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const meal = await prisma.meal.findUnique({ where: { id: req.params.id } });
  if (!meal || meal.cookProfileId !== req.authUser!.id) {
    res.status(404).json({ error: 'Meal not found' });
    return;
  }

  const updated = await prisma.meal.update({ where: { id: req.params.id }, data: parsed.data });
  res.json(updated);
});

app.delete('/cook/meals/:id', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const meal = await prisma.meal.findUnique({ where: { id: req.params.id } });
  if (!meal || meal.cookProfileId !== req.authUser!.id) {
    res.status(404).json({ error: 'Meal not found' });
    return;
  }

  await prisma.meal.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.status(204).send();
});

app.post('/cook/availability', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const parsed = createAvailabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const availability = await prisma.availability.create({
    data: {
      cookProfileId: req.authUser!.id,
      ...parsed.data,
    },
  });

  res.status(201).json(availability);
});

app.put('/cook/availability/:id', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const parsed = updateAvailabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const availability = await prisma.availability.findUnique({ where: { id: req.params.id } });
  if (!availability || availability.cookProfileId !== req.authUser!.id) {
    res.status(404).json({ error: 'Availability not found' });
    return;
  }

  const updated = await prisma.availability.update({ where: { id: req.params.id }, data: parsed.data });
  res.json(updated);
});

app.get('/cook/orders', requireAuth, requireRoles('cook', 'admin'), async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { cookProfileId: req.authUser!.id },
    include: {
      items: {
        include: { meal: { select: { title: true, allergens: true, ingredients: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(orders);
});

app.post('/cook/orders/:id/accept', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const order = await prisma.order.findUnique({ where: { id: req.params.id } });

  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  if (order.cookProfileId !== req.authUser!.id) {
    res.status(403).json({ error: 'Order does not belong to this cook' });
    return;
  }

  if (!canTransitionOrder(order.status, 'ACCEPTED')) {
    res.status(400).json({ error: `Cannot accept order from status ${order.status}` });
    return;
  }

  const updated = await prisma.order.update({ where: { id: req.params.id }, data: { status: 'ACCEPTED' } });

  io.to(`order:${order.id}`).emit('order.statusChanged', { orderId: order.id, status: updated.status });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ORDER_ACCEPTED',
      entityType: 'Order',
      entityId: order.id,
      metadata: { from: order.status, to: 'ACCEPTED' },
    },
  });

  res.json(updated);
});

app.post('/cook/orders/:id/status', requireAuth, requireRoles('cook', 'admin'), requireApprovedCook, async (req, res) => {
  const parsed = updateOrderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const order = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  if (order.cookProfileId !== req.authUser!.id) {
    res.status(403).json({ error: 'Order does not belong to this cook' });
    return;
  }

  if (!canTransitionOrder(order.status, parsed.data.status)) {
    res.status(400).json({ error: `Invalid transition from ${order.status} to ${parsed.data.status}` });
    return;
  }

  const updated = await prisma.order.update({
    where: { id: req.params.id },
    data: { status: parsed.data.status },
  });

  io.to(`order:${order.id}`).emit('order.statusChanged', { orderId: order.id, status: updated.status });

  await prisma.auditLog.create({
    data: {
      actorUserId: req.authUser!.id,
      action: 'ORDER_STATUS_CHANGED',
      entityType: 'Order',
      entityId: order.id,
      metadata: { from: order.status, to: parsed.data.status },
    },
  });

  res.json(updated);
});

app.get('/cook/earnings', requireAuth, requireRoles('cook', 'admin'), async (req, res) => {
  const completedOrders = await prisma.order.findMany({
    where: { cookProfileId: req.authUser!.id, status: 'COMPLETED' },
    select: { totalPence: true, platformFeePence: true },
  });

  const grossPence = completedOrders.reduce((sum, o) => sum + o.totalPence, 0);
  const platformFeesPence = completedOrders.reduce((sum, o) => sum + o.platformFeePence, 0);

  res.json({
    currency: 'GBP',
    grossPence,
    platformFeesPence,
    netPence: grossPence - platformFeesPence,
    payoutsStatus: 'placeholder_pending_stripe_connect_payouts',
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);

if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(port, () => {
    console.log(`API listening on port ${port}`);
  });
}

export { app };
