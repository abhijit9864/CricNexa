# CricNexa

**The Future of Local Cricket.**  
India-first cricket tournament management, real-time ball-by-ball live scoring, TV scoreboards, multi-camera streaming studio, and Razorpay SaaS subscription platform.

## Official Brand Identity (Burgundy + Cream)
- Deep Burgundy: `#421C27`
- Primary Red: `#8F2635`
- Muted Rose: `#D9A6A0`
- Cream: `#F7F0E8`
- Charcoal: `#29212A`

> **Logo asset**: Place the official CricNexa CN monogram logo file provided by the project owner at `apps/web/public/images/cricnexa-logo.png`. The `<CricNexaLogo />` component loads it automatically without redesigning or replacing it.

---

## Architecture

npm workspaces monorepo:

```
apps/
  web/          Next.js 15 + React 19 + Tailwind CSS (http://localhost:3000)
  api/          NestJS 11 REST API + Socket.IO WebSockets (http://localhost:3001/api/v1)
packages/
  database/     PostgreSQL + Prisma ORM schema (26+ normalized models) & seed script
  shared/       Shared API response wrapper, enums, plan config & deterministic scoring engine
```

### API Response Wrapper Standard
Every REST API response (success and error) is globally enforced via NestJS `ResponseInterceptor` and `HttpExceptionFilter`:
```json
{
  "success": true,
  "message": "Request processed successfully.",
  "data": {}
}
```

### Key Routes
- `/` — Public landing page (12 sections)
- `/login`, `/register`, `/forgot-password`, `/reset-password` — Authentication
- `/dashboard` — Organizer overview & KPIs
- `/tournaments`, `/tournaments/[id]` — Tournament CRUD, registrations, fixture generator & NRR points table
- `/teams`, `/players` — Squad management, rosters & duplicate detection
- `/matches` — Match scheduling & matchday launchpad
- `/scoring/[matchId]` — Live ball-by-ball scoring desk with undo & audit trail
- `/live/[matchId]` — Free public live match page (mobile-first, real-time WebSocket)
- `/scoreboard/[matchId]` — Full-screen TV / HDMI / projector scoreboard (3 layout presets)
- `/camera/[matchId]` — Camera Studio (WebRTC preview, RTMP ingest & multi-cam angle switching)
- `/subscriptions`, `/billing` — Plan comparison, Razorpay checkout/test mode & GST invoices
- `/statistics`, `/notifications`, `/profile`, `/settings` — Supporting dashboard pages
- `/admin` — Super Admin console (users, suspension, configurable plan limits, payments, stream monitor, audit logs)

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- Docker Desktop (for PostgreSQL 16 & Redis 7), or a local PostgreSQL 16 instance

### 2. Configure Environment Variables
```bash
cp .env.example .env
cp .env.example apps/api/.env
```
Update `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `ENCRYPTION_KEY`.

### 3. Install Dependencies
```bash
npm install
```

### 4. Start PostgreSQL & Redis
```bash
docker compose up -d
```

### 5. Generate Prisma Client, Migrate & Seed Demo Data
```bash
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

**Seeded Development Accounts** (password: `CricNexa@2026` — change before production!):
- Super Admin: `admin@cricnexa.in`
- Organizer (Pro Plan): `organizer@cricnexa.in`
- Scorer: `scorer@cricnexa.in`

### 6. Run Backend & Frontend
```bash
# Terminal 1 — NestJS API (http://localhost:3001/api/v1)
npm run dev:api

# Terminal 2 — Next.js Web (http://localhost:3000)
npm run dev:web
```

---

## Testing & Verification

```bash
npm run build:shared
npm test
npm run db:validate
npm run build
```

Automated tests cover:
- Deterministic cricket scoring engine (runs, strike rotation, overs, wides, no-balls, byes, leg-byes, penalties, maidens, wickets, retired hurt, fall of wickets, undo recalculation, RRR, match result, NRR)
- Subscription quota helpers
- AES-256-GCM encryption/decryption for RTMP stream keys
- Razorpay HMAC-SHA256 timing-safe signature verification
- Honest unconfigured streaming provider behavior

---

## Streaming Provider Configuration

CricNexa does **not** fake live video feeds when unconfigured. Configure a managed provider in `apps/api/.env`:

- **LiveKit Cloud** (WebRTC + RTMP + HLS):
  ```env
  STREAMING_PROVIDER="livekit"
  LIVEKIT_URL="wss://your-project.livekit.cloud"
  LIVEKIT_API_KEY="..."
  LIVEKIT_API_SECRET="..."
  ```
- **Mux Live** (RTMP + HLS):
  ```env
  STREAMING_PROVIDER="mux"
  MUX_TOKEN_ID="..."
  MUX_TOKEN_SECRET="..."
  ```

---

## Razorpay Configuration

When `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are unset, CricNexa runs in safe server-side **TEST mode** (no real payments are charged, but orders and HMAC-SHA256 verification still execute on the backend).

For live Indian payments:
```env
RAZORPAY_MODE="live"
RAZORPAY_KEY_ID="rzp_live_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="..."
```
Point your Razorpay webhook to: `POST https://<your-api-domain>/api/v1/payments/webhook`.

---

## Production Deployment Checklist
1. Rotate `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `ENCRYPTION_KEY`.
2. Disable demo seeding and rotate all default user passwords.
3. Run `npm run migrate:deploy --workspace=@cricnexa/database` against managed PostgreSQL.
4. Set `NODE_ENV=production`, strict `CORS_ORIGINS`, HTTPS cookies, and automated DB backups.
5. Configure Razorpay live keys + webhook secret.
6. Configure LiveKit / Mux / AWS IVS credentials and S3/R2 storage for logos & recordings.
