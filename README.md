<img width="1391" height="856" alt="Screenshot 2026-12-11 142204" src="https://github.com/user-attachments/assets/d90b617d-1f22-4e22-bfa8-dd7f7039b191" />
<img width="1462" height="833" alt="Screenshot 2026-12-11 142154" src="https://github.com/user-attachments/assets/6909b762-394e-4404-8461-5c47392dcfa9" />
<img width="1356" height="842" alt="Screenshot 2026-12-11 142138" src="https://github.com/user-attachments/assets/7a2fe065-b5c1-4c7c-8a1a-f24f924af55b" />
<img width="1347" height="842" alt="Screenshot 2026-12-11 142128" src="https://github.com/user-attachments/assets/87a8e0c9-531b-4bba-927f-ead5899929c8" />
# Sweety – Blood Glucose Tracker

A full-stack web application for tracking daily blood glucose readings, enforcing daily meal-slot constraints, and reviewing daily and monthly glucose trends. Built with **React (Vite)**, **Node.js**, **Express**, **PostgreSQL**, **Redis**, and **Docker Compose**.

---

## 1. Problem Statement & Objective

People managing blood sugar levels need a reliable, distraction-free way to record readings at consistent points during the day (fasting morning and post-meal slots), prevent accidental duplicate or out-of-range entries, and review short- and medium-term trends without sifting through spreadsheets.

**Objective:** Deliver a secure, containerized full-stack tracker where each authenticated user can:
- Record up to 4 whole-number glucose readings per day (40–600 mg/dl) across fixed meal slots.
- Filter, edit, and delete only their own historical readings with server-side pagination.
- Inspect Daily, Month-to-date, and Previous Calendar Month statistics and visualize monthly trends in a responsive line chart backed by Redis caching.

---

## 2. Key Features

- **User Authentication & Isolation:** Registration (`bcrypt` password hashing), JWT Bearer login, protected React routes, and `GET /api/auth/me` profile verification. Every database query and Redis cache key is scoped to the authenticated user's ID (`req.user.id`).
- **Blood Glucose Readings CRUD:** Create, view (server-side `LIMIT`/`OFFSET` pagination + optional date filter), update, and delete readings.
- **Clinical & Concurrency Rules:**
  - Allowed `time_slot` values: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.
  - Allowed `glucose_value`: whole numbers between `40` and `600` mg/dl.
  - Future dates are rejected across readings and reports.
  - At most one reading per user, date, and time slot (`UNIQUE` constraint + controller validation).
  - Maximum of 4 readings per user per day enforced inside a PostgreSQL transaction using row-level locking (`SELECT ... FOR UPDATE`).
- **Reports & Visualization:**
  - **Daily Report:** Highest, lowest, average (rounded to 1 decimal place), total count, and slot-ordered readings for a selected date.
  - **Month-to-date Report:** Aggregate summary from the 1st of the selected month through the selected date.
  - **Monthly Report:** Aggregate summary for the entire previous calendar month relative to the selected date.
  - **Monthly Glucose Trend Chart:** Interactive Recharts line chart plotting chronological readings across the selected month with custom tooltips.
- **Redis Caching:** Report API responses are cached per user in Redis (300-second TTL) with automatic per-user cache invalidation on reading create/update/delete and graceful fallback to PostgreSQL if Redis is unavailable.
- **Theme Support:** Responsive Light & Dark theme toggle persisted in `localStorage`.

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router DOM 7, Recharts 3, CSS3 |
| Frontend Server (Docker) | Nginx Alpine (SPA fallback routing) |
| Backend | Node.js 22 (ES Modules), Express 5, `pg`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv` |
| Database | PostgreSQL 17 |
| Cache | Redis 7 (`redis` client) |
| Containerization | Docker & Docker Compose |

---

## 4. Architecture Overview

```text
Browser (http://localhost:5137)
   │
   ├── Static React SPA served by Nginx (port 5137 -> 80)
   │      (try_files $uri $uri/ /index.html for /login, /register, /dashboard, ...)
   │
   └── API requests with JWT Bearer token -> Express Backend (http://localhost:5000/api)
                                                │
                                                ├── PostgreSQL 17 (sweety-postgres:5432, host 5433)
                                                │     Users, readings, constraints, aggregates
                                                │
                                                └── Redis 7 (sweety-redis:6379)
                                                      Per-user report cache (300s TTL) + SCAN invalidation
```

In Docker Compose, the backend connects to `postgres:5432` and `redis://redis:6379` over the Compose network. The browser runs on the host machine, so the Vite production build embeds `VITE_API_URL=http://localhost:5000` at build time to reach the host-exposed backend port `5000`.

---

## 5. Project Folder Structure

```text
kenpath-assignment/
  backend/
    database/
      schema.sql                    # PostgreSQL tables, constraints, and indexes
      seed.js                       # Idempotent demo user & sample readings seed script
    src/
      config/
        db.js                       # PostgreSQL Pool & connection check
        redis.js                    # Redis client & connectRedis()
      controllers/
        authController.js           # register, login, currentUser
        readingController.js        # addReading, getReadings (paginated), updateReading, deleteReading
        reportController.js         # daily, month-to-date, monthly, monthly-readings
      middleware/
        authMiddleware.js           # JWT Bearer verification (sets req.user.id)
      routes/
        authRoutes.js               # /api/auth routes
        readingRoutes.js            # /api/readings routes
        reportRoutes.js             # /api/reports routes
      utils/
        cache.js                    # Redis get/set/withReportCache & user cache invalidation
      validators/
        authValidator.js            # Registration & login validation
        readingValidator.js         # Reading, date, month, :id, & pagination validation
      app.js                        # Express app, CORS, JSON parser, routes, JSON error handlers
      server.js                     # Entry point starting Express, PostgreSQL check, & Redis
    .dockerignore
    Dockerfile
    package.json
  frontend/
    public/
      favicon.svg
    src/
      api/
        apiClient.js                # Reusable fetch wrapper reading import.meta.env.VITE_API_URL
        authApi.js                  # loginUser, registerUser, getCurrentUser
        readingsApi.js              # Paginated getReadings, createReading, updateReading, deleteReading
        reportsApi.js               # Daily, month-to-date, monthly, and monthly-readings calls
      components/
        MonthlyGlucoseChart.jsx     # Recharts monthly glucose line chart
        Navbar.jsx                  # App header, navigation links, ThemeToggle, Logout
        ProtectedRoute.jsx          # Redirects to /login when JWT is absent
        ThemeToggle.jsx             # Light/Dark mode switcher
      mocks/
        dashboardPreviewData.js     # Dev-only mock data (excluded in production)
      pages/
        Dashboard.jsx               # Authenticated dashboard + current month chart
        DashboardPreview.jsx        # Dev-only preview route (/dashboard-preview)
        Login.jsx                   # Login page
        Readings.jsx                # Readings CRUD + server-side pagination UI
        Register.jsx                # Registration page
        Reports.jsx                 # Daily, Month-to-date, Monthly reports + chart
      utils/
        readingHelpers.js           # Shared slot labels & date formatting helpers
        theme.js                    # Theme initialization & persistence
      App.jsx                       # Route definitions
      index.css                     # Light & Dark responsive CSS theme
      main.jsx                      # React entry point with BrowserRouter & initTheme()
    .dockerignore
    .env.example
    .gitignore
    Dockerfile
    eslint.config.js
    index.html
    nginx.conf                      # Nginx SPA fallback config
    package.json
    vite.config.js
  .env.example                      # Root environment template for Docker Compose & backend
  .gitignore
  docker-compose.yml
  README.md
  README_NOTES.md
```

---

## 6. Prerequisites

- **Docker Desktop** (or Docker Engine + Docker Compose v2) for containerized setup
- **Node.js (v18+)**, **npm**, and **PostgreSQL** / **Redis** if running services directly outside Docker

---

## 7. Environment Variable Setup

### Root `.env` (for Docker Compose & Backend)

Copy the root template and fill in your own secrets:

```powershell
Copy-Item .env.example .env
```

Variables in [`.env.example`](file:///d:/My-space/kenpath-assignment/.env.example):

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5433
DB_NAME=sweety_db
DB_USER=sweety_user
DB_PASSWORD=your_local_db_password
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
REDIS_URL=redis://localhost:6379
```

*(Never commit `.env` files with real credentials. `docker-compose.yml` passes `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` with fallbacks to `DB_USER`, `DB_PASSWORD`, and `DB_NAME`.)*

### Frontend `.env.example` (for Local Dev without Docker)

Copy `frontend/.env.example` when running the Vite dev server locally:

```powershell
Copy-Item frontend\.env.example frontend\.env.local
```

```env
VITE_API_URL=http://localhost:5000
```

---

## 8. Docker-Based Setup (Recommended)

1. Ensure `.env` exists at the repository root (see Section 7).
2. Validate, build, and start all four services (`postgres`, `redis`, `backend`, `frontend`):
   ```powershell
   docker compose config -q
   docker compose build --no-cache
   docker compose up -d
   ```
3. Check service health and logs:
   ```powershell
   docker compose ps
   docker compose logs --tail=50 backend
   docker compose logs --tail=50 frontend
   ```
   Wait until `sweety-postgres` and `sweety-redis` report `healthy` and `sweety-backend` logs `Connected to Redis` and `Connected to PostgreSQL database`.

---

## 9. Database Schema Initialization

- On a **brand-new** PostgreSQL Docker volume, `docker-compose.yml` mounts `./backend/database/schema.sql` into `/docker-entrypoint-initdb.d/01-schema.sql`, creating the `users` and `readings` tables automatically.
- If the volume already existed before `schema.sql` was applied (or if running PostgreSQL locally), apply the schema manually without deleting any existing data:

  **Docker PostgreSQL:**
  ```powershell
  Get-Content backend\database\schema.sql | docker compose exec -T postgres psql -U sweety_user -d sweety_db
  ```

  **Local PostgreSQL:**
  ```powershell
  psql -U postgres -d sweety_db -f backend/database/schema.sql
  ```

### Database Seeding (Optional Demo Account)

An idempotent seed script ([backend/database/seed.js](file:///d:/My-space/kenpath-assignment/backend/database/seed.js)) creates a demo user with 18 realistic sample glucose readings across relative recent dates and the previous calendar month (covering `morning`, `after_breakfast`, `after_lunch`, and `after_dinner` slots).

- **Run inside Docker:**
  ```powershell
  docker compose exec backend npm run seed
  ```
- **Run locally (from `backend/`):**
  ```powershell
  cd backend
  npm run seed
  ```

**Demo login credentials (intended for local reviewer testing only):**
- **Email:** `demo@sweety.com`
- **Password:** `Demo@123`

Re-running `npm run seed` reuses the existing `demo@sweety.com` user without overwriting their password or creating duplicate readings.

---

## 10. Local Development Setup (Without Docker Containers for App Code)

1. Start PostgreSQL and Redis (or run only the infra containers: `docker compose up -d postgres redis`).
2. Configure `backend/.env` with `DB_PORT=5433` (or your local PostgreSQL port), `DB_HOST=localhost`, `REDIS_URL=redis://localhost:6379`, and `JWT_SECRET`.
3. Start the backend:
   ```powershell
   cd backend
   npm install
   npm run dev
   ```
4. Configure `frontend/.env.local` with `VITE_API_URL=http://localhost:5000` and start Vite:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

---

## 11. Application Access URLs

| Service | Docker URL | Local Dev URL |
| --- | --- | --- |
| Frontend (React + Nginx / Vite) | `http://localhost:5137` | `http://localhost:5173` |
| Backend API | `http://localhost:5000/api` | `http://localhost:5000/api` |
| Health Check | `http://localhost:5000/api/health` | `http://localhost:5000/api/health` |
| DB Health Check | `http://localhost:5000/api/health/db` | `http://localhost:5000/api/health/db` |

---

## 12. API Endpoints

All protected endpoints require `Authorization: Bearer <token>`.

### Health & Authentication

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Express server health check |
| `GET` | `/api/health/db` | No | PostgreSQL connectivity check |
| `POST` | `/api/auth/register` | No | Register user (`name`, `email`, `password` ≥ 8 chars) |
| `POST` | `/api/auth/login` | No | Authenticate and return JWT + user info |
| `GET` | `/api/auth/me` | Yes | Return authenticated user (`id`, `name`, `email`) |

### Blood Glucose Readings

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/readings` | Yes | Add reading (`reading_date`, `time_slot`, `glucose_value`) |
| `GET` | `/api/readings` | Yes | Paginated readings (`?page=1&limit=20`, optional `&date=YYYY-MM-DD`) |
| `PUT` | `/api/readings/:id` | Yes | Update an existing reading owned by the user |
| `DELETE` | `/api/readings/:id` | Yes | Delete a reading owned by the user |

### Reports (Cached in Redis, 300s TTL)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Yes | Daily summary (`MAX`, `MIN`, `AVG`, `COUNT`) + readings |
| `GET` | `/api/reports/month-to-date?date=YYYY-MM-DD` | Yes | Summary from 1st of month through `date` |
| `GET` | `/api/reports/monthly?date=YYYY-MM-DD` | Yes | Summary for previous calendar month |
| `GET` | `/api/reports/monthly-readings?month=YYYY-MM` | Yes | Chronological readings for monthly line chart |

---

## 13. Testing Instructions

1. **Frontend Lint & Build:**
   ```powershell
   cd frontend
   npm run lint
   npm run build
   ```
2. **Backend Health & API Verification:**
   - Open `http://localhost:5000/api/health` and `http://localhost:5000/api/health/db` to confirm `200 OK`.
   - Open `http://localhost:5137` in a browser, register a new account at `/register`, log in at `/login`, and test adding, filtering, paginating, editing, and deleting readings, plus viewing Daily, Month-to-date, and Monthly reports and the monthly chart.

---

## 14. Troubleshooting Common Issues

- **Frontend API requests fail or hit the wrong port:** Vite embeds `VITE_API_URL` at build time. Ensure `VITE_API_URL=http://localhost:5000` is passed as a Docker build arg (`docker compose build --no-cache frontend`) or set in `frontend/.env.local`.
- **Direct refresh on `/login` or `/dashboard` returns 404 in Docker:** Verify `frontend/nginx.conf` exists and is copied to `/etc/nginx/conf.d/default.conf` with `try_files $uri $uri/ /index.html;`.
- **PostgreSQL authentication or `relation "users" does not exist` error:** Confirm `.env` credentials match the existing PostgreSQL volume, and run `schema.sql` using the command in Section 9.
- **Redis unreachable:** Reports automatically fall back to PostgreSQL when Redis is down. Check `docker compose ps` and `docker compose logs redis`.

---

## 15. Security Notes

- Passwords are hashed with `bcrypt` (`SALT_ROUNDS = 10`) and never returned in API responses.
- Protected endpoints require a valid signed JWT (`JWT_SECRET` from environment variables) and scope all queries and cache keys to `req.user.id`.
- All PostgreSQL queries use parameterized placeholders (`$1`, `$2`, ...).
- `.env` files are excluded via `.gitignore` and `.dockerignore`, and database credentials are never passed to frontend build arguments.
