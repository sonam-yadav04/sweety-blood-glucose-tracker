# Sweety – Blood Glucose Tracker 

A RESTful backend API for **Sweety – Blood Glucose Tracker**, built with Node.js, Express, and PostgreSQL. Users can register, log in with JWT authentication, record up to four daily blood glucose readings across fixed meal-time slots, and view daily, month-to-date, and monthly summary reports.

---

## Technologies Used

- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js (`^5.3.0`)
- **Database:** PostgreSQL (`pg` connection pool, parameterized SQL queries)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) & password hashing (`bcrypt`)
- **Configuration & Middleware:** `dotenv`, `cors`, `nodemon` (dev)

---

## Main Features

- **User Authentication:** Register accounts with `bcrypt`-hashed passwords, log in to receive a JWT, and fetch the authenticated user profile (`GET /api/auth/me`).
- **Blood Glucose Readings CRUD:** Create, retrieve (all or filtered by date), update, and delete readings owned by the authenticated user.
- **Domain Rules & Concurrency Safety:**
  - Allowed `time_slot` values: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.
  - Allowed `glucose_value`: whole numbers between `40` and `600` mg/dL.
  - No future dates allowed.
  - One reading per user, date, and time slot (enforced in controller + PostgreSQL `UNIQUE` constraint).
  - Maximum of 4 readings per user per day (enforced inside a PostgreSQL transaction using row-level locking `FOR UPDATE`).
- **Reports:** Daily, Month-to-Date, and Previous Calendar Month reports returning `MAX`, `MIN`, `AVG` (rounded to 1 decimal place), and `COUNT` (`null` stats and `0` count when no readings exist).

---

## Backend Folder Structure

```text
backend/
  database/
    schema.sql                  # PostgreSQL tables, constraints, and indexes
  src/
    config/
      db.js                     # PostgreSQL Pool configuration & connection check
    controllers/
      authController.js         # Register, login, current user handlers
      readingController.js      # Readings CRUD handlers
      reportController.js       # Daily, month-to-date, and monthly reports
    middleware/
      authMiddleware.js         # JWT Bearer verification (sets req.user.id)
    routes/
      authRoutes.js             # /api/auth routes
      readingRoutes.js          # /api/readings routes
      reportRoutes.js           # /api/reports routes
    validators/
      authValidator.js          # Register & login input validation
      readingValidator.js       # Reading body, date query, and :id validation
    app.js                      # Express app, middleware, routes, error handlers
    server.js                   # Entry point loading .env and starting server
  .env.example                  # Environment variable template
  .gitignore
  package.json
```

---

## Prerequisites

- **Node.js** 
- **npm**
- **PostgreSQL** (running locally with `psql` CLI or pgAdmin)

---

## Installation & Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. PostgreSQL Database Setup

Create the database locally using `psql`:

```bash
psql -U postgres -c "CREATE DATABASE sweety_db;"
```

Apply the schema from `backend/database/schema.sql`:

```bash
psql -U postgres -d sweety_db -f database/schema.sql
```

### 3. Environment Variables

Copy `backend/.env.example` to `backend/.env`:

```bash
cp .env.example .env
```

*(On Windows PowerShell: `Copy-Item .env.example .env`)*

Update `backend/.env` with your local PostgreSQL credentials and a strong `JWT_SECRET`:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=sweety_db
DB_USER=postgres
DB_PASSWORD=your_actual_postgres_password

JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
```

### 4. Start the Backend Server

- **Development mode** (auto-reloads with `nodemon`):
  ```bash
  npm run dev
  ```
- **Production / standard mode**:
  ```bash
  npm start
  ```

Verify the server and database connection:
- `GET http://localhost:5000/api/health` → checks Express is running
- `GET http://localhost:5000/api/health/db` → checks PostgreSQL connectivity

---

## Authentication (JWT Bearer Token)

Protected endpoints require a JWT obtained from `POST /api/auth/login`.

1. Register a user via `POST /api/auth/register`.
2. Log in via `POST /api/auth/login` and copy the `token` from the JSON response.
3. Send the token on every protected request in the `Authorization` header:
   ```text
   Authorization: Bearer <your_jwt_token>
   ```
   In **Postman** or **Thunder Client**, open the **Auth** tab, choose **Bearer Token**, and paste the token.

---

## API Endpoints

### Health Checks

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Verify Express server is running |
| `GET` | `/api/health/db` | No | Verify PostgreSQL pool connection |

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Register a new user |
| `POST` | `/api/auth/login` | No | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Yes | Get authenticated user's profile |

### Blood Glucose Readings (`/api/readings`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/readings` | Yes | Add a new blood glucose reading |
| `GET` | `/api/readings` | Yes | Get all readings for the logged-in user |
| `GET` | `/api/readings?date=YYYY-MM-DD` | Yes | Get readings for a specific date |
| `PUT` | `/api/readings/:id` | Yes | Update a reading owned by the user |
| `DELETE` | `/api/readings/:id` | Yes | Delete a reading owned by the user |

### Reports (`/api/reports`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Yes | Daily summary (`MAX`, `MIN`, `AVG`, `COUNT`) + readings |
| `GET` | `/api/reports/month-to-date?date=YYYY-MM-DD` | Yes | Summary from the 1st of the month through `date` |
| `GET` | `/api/reports/monthly?date=YYYY-MM-DD` | Yes | Summary for the entire previous calendar month |

---

## Example Requests

### Register User (`POST /api/auth/register`)

```json
{
  "name": "Sonam",
  "email": "sonam@example.com",
  "password": "pass****"
}
```

### Login (`POST /api/auth/login`)

```json
{
  "email": "sonam@example.com",
  "password": "pass******"
}
```

### Add Reading (`POST /api/readings`)

**Header:** `Authorization: Bearer <token>`

```json
{
  "reading_date": "2026-12-09",
  "time_slot": "morning",
  "glucose_value": 110
}
```

### Update Reading (`PUT /api/readings/1`)

**Header:** `Authorization: Bearer <token>`

```json
{
  "reading_date": "2026-12-09",
  "time_slot": "after_breakfast",
  "glucose_value": 145
}
```

### Daily Report (`GET /api/reports/daily?date=2026-12-09`)

**Header:** `Authorization: Bearer <token>`

Response (`200 OK`):

```json
{
  "success": true,
  "date": "2026-12-09",
  "summary": {
    "highest": 145,
    "lowest": 110,
    "average": 127.5,
    "total_readings": 2
  },
  "readings": [
    {
      "id": 1,
      "reading_date": "2026-12-09",
      "time_slot": "morning",
      "glucose_value": 110
    },
    {
      "id": 2,
      "reading_date": "2026-12-09",
      "time_slot": "after_breakfast",
      "glucose_value": 145
    }
  ]
}
```
