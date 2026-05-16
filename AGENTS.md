# AGENTS

## Current state (important)
- This repo is an early NestJS API skeleton; `README.md` is still the default Nest template and is not source-of-truth for this project.
- Follow `SPRINTS_FACTURACION_SUNAT.md` for product scope and rollout order.

## Setup and run commands
- Install deps: `npm install`
- Start dev server: `npm run start:dev`
- Build: `npm run build`
- Lint (auto-fixes enabled): `npm run lint`
- Unit tests: `npm run test`
- E2E tests: `npm run test:e2e`

## Required local services
- Local infra is defined in `compose.yml` and currently includes MinIO and Redis.
- Start infra manually when needed: `docker compose -f compose.yml up -d`
- MinIO expects bucket `fact-storage` (see `.env.example`).
- PostgreSQL is expected via `DATABASE_URL` (Neon is used in this repo; no local Postgres service in compose).

## Prisma and codegen gotchas
- Prisma client is generated to a custom path: `src/generated/prisma` (see `prisma/schema.prisma`).
- If `src/generated/prisma` is missing or imports fail, run `npx prisma generate` before build/test.
- Apply migrations with `npx prisma migrate dev`.
- Seed data is implemented at `prisma/seed.ts`; run with `npx tsx prisma/seed.ts`.

## Environment and config constraints
- Runtime env is validated by Joi at boot in `src/config/env.config.ts`; missing/invalid variables fail startup.
- Keep `.env.example` and Joi schema in sync whenever adding/removing env vars.
- `API_PREFIX` is used as Nest global prefix in `src/main.ts`.

## Codebase wiring you should not guess
- Entry point: `src/main.ts`.
- Root module: `src/app.module.ts`.
- Prisma module/service live at `src/database/prisma/*` and are imported from `AppModule`.
- Path alias `@/*` maps to `src/*` (see `tsconfig.json`).

## Tooling behavior that affects edits
- ESLint runs with type-aware config (`typescript-eslint` project service) and `prettier/prettier` as error.
- `npm run lint` uses `--fix`; expect automatic file edits.
- Prettier config is minimal: single quotes + trailing commas.

## Nest-specific repo quirks
- `nest-cli.json` copies `public/**/*` into `dist/public`; keep `public/favicon.ico` present because `src/main.ts` serves it via `serve-favicon`.
- Global prefix excludes `/` and `/health` explicitly (`src/main.ts`).

## Nest CLI generation rule
- When creating new Nest artifacts, use Nest CLI instead of manual file scaffolding.
- Examples:
  - Module: `nest g mo modules/<module-name>`
  - Controller: `nest g co modules/<module-name>/<name> --flat`
  - Service: `nest g s modules/<module-name>/<name> --flat`
- Apply the same rule to other artifacts (guards, interceptors, pipes, etc.): generate with `nest g ...` first, then edit.
- Keep module, controller, and service files at the module root level by default (avoid nested `controllers/` and `services/` folders unless there is a clear need).
- For integrations, keep `*.module.ts` and `*.service.ts` together at `src/integrations/<integration-name>/`.

## Near-term architecture direction
- The planned target structure is `src/modules/*` for business modules and dedicated integration/database/common layers.
- Before broad feature work, align new modules with the structure defined in `SPRINTS_FACTURACION_SUNAT.md` to avoid rework.
