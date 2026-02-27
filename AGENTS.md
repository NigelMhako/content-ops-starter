# AGENTS.md

## Project rules (durable)

### Monorepo layout
- Keep this repository organized as:
  - `/apps/mobile` — Expo React Native app.
  - `/apps/admin` — Next.js admin app.
  - `/apps/api` — Node.js + TypeScript backend API.
  - `/packages/shared` — shared types, schemas, validators, and cross-app contracts.
  - `/packages/ui` — shared UI components (reuse here before duplicating in apps).

### Core tech constraints
- Use **TypeScript everywhere** (apps, packages, scripts, tests).
- Backend default is **NestJS**.
- If NestJS is not used, backend stack must be **Express + zod + Prisma**.
- Database must be **Postgres + Prisma**.

### Auth, authorization, and realtime
- Implement auth with **JWT access tokens + refresh tokens**.
- Enforce **RBAC** with roles: `customer`, `cook`, `admin`.
- Realtime features must use **Socket.io**.

### Payments and external services
- Payments must use **Stripe Connect (Express accounts)** with a platform fee model.
- Keep payment logic behind a **service interface/adapter** (no direct provider coupling in business logic).
- Store all Stripe/API keys in environment variables only.
- Images must use **Cloudinary signed uploads**.
- Persist image **URLs only** in the database.
- Treat verification documents as **private assets** (never public URLs).

### UK compliance assumptions
- Cooks must **not** go live until admin verification is approved.
- Meal listings must include:
  - full ingredients
  - UK FSA **14-allergen flags**
- Keep immutable audit logs for:
  - verification approval/rejection actions
  - order lifecycle actions
  - payment actions

### Testing expectations
- Maintain API **unit tests** and **integration tests**.
- Maintain at least basic **E2E smoke tests** for critical flows.

### Standard commands
- `pnpm install`
- `pnpm lint`
- `pnpm test`
- `pnpm dev`

### Secrets and environment hygiene
- Never commit secrets, tokens, or private keys.
- Provide and keep updated `.env.example` files for each app/package that needs env vars.
