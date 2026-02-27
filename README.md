# Content Ops Starter Monorepo

## Structure
- `apps/api` — Node.js + TypeScript API (Express scaffold, Prisma, lint/test setup)
- `apps/mobile` — Expo React Native TypeScript app
- `apps/admin` — Next.js TypeScript app
- `packages/shared` — shared TypeScript types + zod schemas
- `packages/ui` — optional shared UI package

## Prerequisites
- Node.js 20+
- pnpm 9+
- Docker (for local Postgres)

## Setup
1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start Postgres:
   ```bash
   docker compose up -d
   ```
3. Copy API env template:
   ```bash
   cp apps/api/.env.example apps/api/.env
   ```
4. Run Prisma migrations from the API workspace:
   ```bash
   pnpm --filter @content-ops/api prisma:migrate
   ```
5. Seed an initial admin user:
   ```bash
   pnpm --filter @content-ops/api prisma:seed
   ```

## Common commands
- Start all apps that expose a dev script:
  ```bash
  pnpm dev
  ```
- Lint (API):
  ```bash
  pnpm lint
  ```
- Test (API):
  ```bash
  pnpm test
  ```

## Notes
- Do not commit real secrets. Use `.env.example` as placeholders only.
- Database is Postgres with Prisma schema/migrations in `apps/api/prisma`.

## API auth + RBAC notes
- RBAC middleware enforces role checks (`customer/cook/admin`).
- Cook-only actions (create meals, accept orders) require cook status `APPROVED`.

## API auth endpoints
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /me` (requires Bearer access token)

Server supports multi-role users (`customer`, `cook`, `admin`) and enforces RBAC on protected routes.

## Customer API endpoints
- `GET /meals?lat&lng&radiusKm&dietary&allergensExclude&priceMin&priceMax`
- `GET /cooks/:id`
- `POST /orders`
- `GET /orders/:id`
- `GET /orders`

Meal responses include explicit `ingredients` and `allergens` arrays; location filtering uses Haversine distance.

## Cook API endpoints
- `POST /cook/meals`
- `PUT /cook/meals/:id`
- `DELETE /cook/meals/:id`
- `POST /cook/availability`
- `PUT /cook/availability/:id`
- `GET /cook/orders`
- `POST /cook/orders/:id/accept`
- `POST /cook/orders/:id/status`
- `GET /cook/earnings`

Cook routes require RBAC (`cook` or `admin`), and meal/order action routes require approved cook status.

## Admin API endpoints
- `GET /admin/cooks?status=PENDING|APPROVED|REJECTED`
- `GET /admin/cooks/:id`
- `POST /admin/cooks/:id/approve`
- `POST /admin/cooks/:id/reject` (body: `{ reason }`)
- `GET /admin/audit-logs?entityType&actorUserId&dateFrom&dateTo`

All admin actions append audit log entries for traceability.

## Payments API endpoints
- `POST /payments/connect/account`
- `GET /payments/connect/onboarding-link`
- `POST /webhooks/stripe`

Order creation now creates a Stripe PaymentIntent in GBP and stores `stripePaymentIntentId` on `Order`; platform fee uses `PLATFORM_FEE_PERCENT`.

## Images API endpoint
- `POST /images/signature` returns Cloudinary signed upload params (`timestamp`, `signature`, `apiKey`, `cloudName`, `folder`, `tags`).

Use `type=verification-document` for restricted verification uploads (private folder/tag); persist only Cloudinary `secure_url` values in DB.

## Realtime (Socket.io)
- JWT-authenticated Socket.io handshake (Bearer access token).
- Rooms:
  - `user:{userId}`
  - `order:{orderId}` (after authorized join)
- Events emitted:
  - `order.statusChanged`
  - `message.new`

Fallback REST for order chat:
- `GET /orders/:id/messages`
- `POST /orders/:id/messages`

## Mobile app notes
- Includes auth screens (login/register) and role-based stacks for customer/cook.
- Settings includes a role switcher for multi-role users and rehydrates visible navigation stack.
- API client supports access-token refresh and optional push-token capture endpoint (`POST /users/push-token`) for future Expo push notifications.
- Checkout requires allergen acknowledgement before allowing order placement.

## Admin app notes
- Admin login uses the same API auth (`/auth/login`) and bearer token flow with refresh.
- Includes pending cooks list, cook verification detail (docs + approve/reject with reason), and audit logs table with filters.
- RBAC is enforced by API (`admin` role required on admin endpoints).

## UK compliance assumptions
- Cooks cannot go live until admin verification is approved.
- Meal listings must include ingredients plus UK FSA 14 allergen flags.
- Audit logs are kept for verification decisions and order/payment lifecycle actions.

## Allergen model
- API enforces a 14-flag allergen set per meal.
- Customer checkout UI shows allergens prominently and requires explicit acknowledgement before placing orders.

## Verification workflow
1. Cook uploads verification documents via signed Cloudinary upload (restricted folder/tag).
2. Admin reviews pending cooks and documents in admin app.
3. Admin approves/rejects cooks; decision and reason are written to audit logs.
4. Only APPROVED cooks can create meals or accept/update orders.
