# Sweety – Blood Glucose Tracker: Submission & Reviewer Notes

## 1. Assignment Implementation Summary

**Sweety – Blood Glucose Tracker** is a containerized full-stack web application built step by step with React + Vite, Node.js + Express, PostgreSQL, and Redis. All core backend APIs, frontend workflows, caching, pagination, charting, and Docker Compose orchestration are implemented and verified.

---

## 2. Features Completed

- **Authentication & Authorization:**
  - User registration (`POST /api/auth/register`) with input validation, normalized lowercase emails, duplicate email rejection (`409`), and `bcrypt` hashing.
  - User login (`POST /api/auth/login`) returning a signed JWT (`expiresIn: 1d`).
  - Current user profile (`GET /api/auth/me`) and `ProtectedRoute` guard on `/dashboard`, `/readings`, and `/reports`.
  - Logout clearing the JWT from `localStorage` and redirecting to `/login`.
- **Blood Glucose Readings CRUD & Pagination:**
  - Create (`POST /api/readings`), Update (`PUT /api/readings/:id`), Delete (`DELETE /api/readings/:id`), and Paginated Read (`GET /api/readings?page=1&limit=20&date=YYYY-MM-DD`).
  - Server-side PostgreSQL `LIMIT`/`OFFSET` pagination returning `{ success, data, page, limit, total, totalPages }`.
  - Validation of whole-number glucose (`40`–`600` mg/dl), valid calendar dates (no future dates), fixed meal slots (`morning`, `after_breakfast`, `after_lunch`, `after_dinner`), 1 reading per slot per day, and max 4 readings per user per day.
- **Reports & Visualization:**
  - Daily Report (`GET /api/reports/daily?date=...`), Month-to-date Report (`GET /api/reports/month-to-date?date=...`), Monthly Previous-Calendar-Month Report (`GET /api/reports/monthly?date=...`), and Monthly Chart Readings (`GET /api/reports/monthly-readings?month=YYYY-MM`).
  - Responsive Recharts `LineChart` displaying monthly readings chronologically with custom tooltips (`reading_date`, `time_slot`, `glucose_value`).
- **Redis Caching:**
  - 5-minute (`300s`) TTL caching on all report endpoints, user-scoped cache keys, non-blocking `SCAN`-based user cache invalidation on reading mutations, and automatic fallback to PostgreSQL if Redis is unavailable.
- **UI & Docker Packaging:**
  - Responsive Light/Dark theme switcher persisted in `localStorage`.
  - Multi-stage frontend Docker build with Nginx SPA fallback (`frontend/nginx.conf`), backend Dockerfile, and `docker-compose.yml` with PostgreSQL and Redis health checks.

---

## 3. Architecture & Technology Decisions

- **Raw `pg` Pool over ORM:** Parameterized SQL queries keep database behavior transparent and allow explicit transaction control (`BEGIN` / `COMMIT` / `ROLLBACK`) and row-level locking (`SELECT ... FOR UPDATE` on the user's row) to prevent race conditions on the 4-readings-per-day limit.
- **Separated Validators & Controllers:** Input validation lives in `backend/src/validators/` and is reused across `POST`, `GET`, `PUT`, and report handlers without duplicating rules.
- **Build-Time Frontend Env Injection:** `VITE_API_URL=http://localhost:5000` is passed via `docker-compose.yml` build args and `frontend/Dockerfile` (`ARG`/`ENV`) because Vite embeds `import.meta.env.*` at compile time, and the browser calls the host-exposed backend port `5000`.
- **Nginx SPA Fallback:** `frontend/nginx.conf` routes unknown paths to `/index.html` so direct browser navigation or refreshes on `/login`, `/register`, `/dashboard`, `/readings`, and `/reports` work cleanly.

---

## 4. Authentication & Authorization Approach

- Passwords are salted and hashed with `bcrypt` (`SALT_ROUNDS = 10`).
- `authenticate` middleware ([backend/src/middleware/authMiddleware.js](file:///d:/My-space/kenpath-assignment/backend/src/middleware/authMiddleware.js)) verifies `Authorization: Bearer <token>` using `process.env.JWT_SECRET` and sets `req.user = { id: decoded.id }`.
- Reading and report SQL queries always filter with `WHERE user_id = $1` using `req.user.id`. Unowned or missing reading IDs return `404` on `PUT` and `DELETE`.

---

## 5. Database Design Summary

Defined in [backend/database/schema.sql](file:///d:/My-space/kenpath-assignment/backend/database/schema.sql):
- **`users`:** `id` (`SERIAL PRIMARY KEY`), `name`, `email` (`UNIQUE NOT NULL`), `password` (`NOT NULL`), `created_at`, `updated_at`.
- **`readings`:** `id` (`SERIAL PRIMARY KEY`), `user_id` (`REFERENCES users(id) ON DELETE CASCADE`), `reading_date` (`DATE`), `time_slot` (`CHECK` constraint for the 4 allowed slots), `glucose_value` (`INTEGER`, `CHECK (glucose_value BETWEEN 40 AND 600)`), `created_at`, `updated_at`, `CONSTRAINT uq_readings_user_date_slot UNIQUE (user_id, reading_date, time_slot)`.
- **Index:** `idx_readings_user_date` on `readings (user_id, reading_date DESC)`.

---

## 6. Redis Usage Summary

Implemented in [backend/src/utils/cache.js](file:///d:/My-space/kenpath-assignment/backend/src/utils/cache.js):
- **Key patterns:**
  - `reports:user:<userId>:daily:<YYYY-MM-DD>`
  - `reports:user:<userId>:month-to-date:<YYYY-MM-DD>`
  - `reports:user:<userId>:monthly:<YYYY-MM-DD>`
  - `reports:user:<userId>:monthly-readings:<YYYY-MM>`
- **TTL:** `300` seconds (`{ EX: 300 }`).
- **Invalidation:** `invalidateUserReportCache(userId)` runs `scanIterator` matching `reports:user:<userId>:*` and deletes only that user's keys after `addReading`, `updateReading`, or `deleteReading` commits.
- **Resilience:** Checks `redisClient.isReady` and catches JSON/Redis errors so reports continue serving directly from PostgreSQL if Redis is offline.

---

## 7. Docker Setup & Services

| Container | Image / Build | Host Port | Purpose |
| --- | --- | --- | --- |
| `sweety-postgres` | `postgres:17-alpine` | `5433 -> 5432` | Persistent database (`postgres_data` volume) + `pg_isready` health check |
| `sweety-redis` | `redis:7-alpine` | `6379 -> 6379` | Append-only Redis cache (`redis_data` volume) + `redis-cli ping` health check |
| `sweety-backend` | `./backend/Dockerfile` | `5000 -> 5000` | Express API waiting for healthy `postgres` and `redis` |
| `sweety-frontend` | `./frontend/Dockerfile` | `5137 -> 80` | Multi-stage Vite build served by Nginx with SPA fallback |

---

## 8. API & Docker Verification Results

Verified against the live Docker Compose stack (`docker compose up -d`):
- `docker compose config -q` and `docker compose build --no-cache` exited with `0`; all 4 containers started (`postgres` and `redis` healthy, `backend` connected to both Redis and PostgreSQL, `frontend` Nginx running).
- Frontend SPA routes (`/`, `/login`, `/register`, `/dashboard`) returned HTTP `200` on `http://localhost:5137`, and the built JS bundle contains `http://localhost:5000`.
- `GET /api/health` and `GET /api/health/db` returned `200` (`database: "connected"`).
- Unauthenticated `GET /api/readings` and `GET /api/reports/daily` returned `401`.
- Registration (`201`, duplicate `409`), login (`401` invalid, `200` valid), `/api/auth/me` (`200`), reading CRUD (`201`, duplicate slot `409`, `200` paginated list, `200` update, `200` delete, `404` after delete), and cross-user isolation (`404` on another user's reading ID) all passed.
- Daily, month-to-date, monthly, and monthly-readings report endpoints all returned `200`.
- **Database Seed Script (`backend/database/seed.js` / `npm run seed`):**
  - Ran `npm run seed` twice against Docker PostgreSQL (`docker compose exec backend npm run seed`): first run created `demo@sweety.com` with a `bcrypt` hash and 18 sample readings across all 4 slots; second run reused the existing account and inserted `0` duplicates.
  - Verified login via `POST /api/auth/login` (`200`) and confirmed `GET /api/reports/daily`, `GET /api/reports/month-to-date`, `GET /api/reports/monthly`, and `GET /api/reports/monthly-readings` all return the seeded readings.

---

## 9. Assumptions, Limitations & Known Notes

- **Demo Account Seeding:** `schema.sql` creates empty tables, while `backend/database/seed.js` (`npm run seed`) populates a demo account (`demo@sweety.com` / `Demo@123`) with relative-date sample readings for local reviewer testing. Reviewers can either run the seed script or register a fresh account via `/register`.
- **Dev-only preview route:** `/dashboard-preview` (`DashboardPreview.jsx` + `mocks/dashboardPreviewData.js`) is guarded by `import.meta.env.DEV` so it is excluded in production/Docker builds (`npm run build`).
- **No automated test suite or refresh tokens:** Per project scope, unit/E2E test frameworks (Jest/Vitest/Playwright) and refresh tokens were not added.
- **Bundle size notice:** Vite outputs an informational chunk-size warning (~697 kB JS) because Recharts is bundled in the main chunk; functionality is unaffected.

---

## 10. Exact Reviewer Run & Test Steps

1. Copy `.env.example` to `.env` at the repo root and set `DB_PASSWORD` and `JWT_SECRET`.
2. Build and start containers:
   ```powershell
   docker compose up -d --build
   ```
3. If using an existing empty Postgres volume, apply the schema:
   ```powershell
   Get-Content backend\database\schema.sql | docker compose exec -T postgres psql -U sweety_user -d sweety_db
   ```
4. *(Optional)* Seed the demo account and sample readings:
   ```powershell
   docker compose exec backend npm run seed
   ```
5. Open `http://localhost:5137` (redirects to `/login`).
6. Log in using the seeded demo account (`demo@sweety.com` / `Demo@123`) or click **Register** to create a new account.
7. Verify `/dashboard` greets you by name and renders the current month's chart.
8. Open **Readings** (`/readings`) to add, filter by date, paginate, edit, and delete readings.
9. Open **Reports** (`/reports`) to test Daily, Month-to-date, and Monthly tabs plus the monthly chart.
10. Click **Logout** and confirm `/dashboard` redirects back to `/login`.

---

## 11. Final Submission Checklist

- [x] `docker-compose.yml` builds and starts all 4 services cleanly
- [x] `frontend/nginx.conf` handles React Router SPA routes (`/login`, `/register`, `/dashboard`, `/readings`, `/reports`)
- [x] `VITE_API_URL=http://localhost:5000` baked into frontend Docker build (never `backend:5000`)
- [x] PostgreSQL schema and constraints applied (`users`, `readings`)
- [x] Idempotent database seed script (`backend/database/seed.js`) verified twice without duplicates
- [x] Redis caching + per-user invalidation + fallback verified
- [x] `.env` excluded from Git via `.gitignore` and `.dockerignore`
- [x] `README.md` and `README_NOTES.md` complete and accurate
