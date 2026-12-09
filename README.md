# Sweety – Blood Glucose Tracker

A full-stack web application for tracking daily blood glucose readings and reviewing glucose trends, built with **React (Vite)**, **Node.js**, **Express**, and **PostgreSQL**.

Users can register and log in with JWT authentication, record up to four daily blood glucose readings across fixed meal-time slots, edit or delete their readings, and view **Daily**, **Month-to-date**, and **Monthly** summary reports.

---

## Technologies Used

### Backend
- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js (`^5.3.0`)
- **Database:** PostgreSQL (`pg` connection pool, parameterized SQL queries)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) & password hashing (`bcrypt`)
- **Configuration & Dev:** `dotenv`, `cors`, `nodemon`

### Frontend
- **Library & Build Tool:** React (`^19.3.1`), Vite (`^8.4.0`)
- **Routing:** `react-router-dom` (`^7.18.7`)
- **Networking & Styling:** Fetch API (`apiClient.js`), custom responsive CSS

---

## Main Features

- **User Authentication:** Register accounts (`bcrypt` password hashing), log in to receive a JWT, protect routes, view profile (`GET /api/auth/me`), and log out cleanly.
- **Blood Glucose Readings CRUD:** Create, view (all or filtered by date), edit, and delete readings belonging strictly to the logged-in user.
- **Domain Rules & Concurrency Safety:**
  - Allowed `time_slot` values: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.
  - Allowed `glucose_value`: whole numbers between `40` and `600` mg/dl.
  - Future dates are rejected across readings and reports.
  - One reading per user, date, and time slot (validated in controller + PostgreSQL `UNIQUE` constraint).
  - Maximum of 4 readings per user per day (enforced inside a PostgreSQL transaction with `SELECT ... FOR UPDATE`).
- **Reports:**
  - **Daily Report:** Highest, lowest, average (1 decimal place), total count, and slot-ordered readings for a selected date.
  - **Month-to-date Report:** Summary from the 1st of the selected month through the selected date.
  - **Monthly Report:** Summary for the entire previous calendar month relative to the selected date.

---

## Project Structure

```text
kenpath-assignment/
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
      app.js                      # Express app, middleware, routes, JSON error handlers
      server.js                   # Entry point loading .env and starting server
    .env.example                  # Backend environment variable template
    package.json
  frontend/
    src/
      api/
        apiClient.js              # Reusable Fetch wrapper + Bearer token header
        authApi.js                # loginUser, registerUser, getCurrentUser
        readingsApi.js            # Readings CRUD API calls
        reportsApi.js             # Daily, month-to-date, and monthly report calls
      components/
        Navbar.jsx                # App header, navigation links, logout button
        ProtectedRoute.jsx        # Redirects unauthenticated users to /login
      pages/
        Dashboard.jsx             # Welcome page loading GET /api/auth/me
        Login.jsx                 # Login form + JWT storage
        Readings.jsx              # Add, view, filter, edit, delete readings
        Register.jsx              # Registration form
        Reports.jsx               # Daily, Month-to-date, and Monthly reports UI
      utils/
        readingHelpers.js         # Shared time-slot labels and date helpers
      App.jsx                     # Route configuration
      index.css                   # Responsive healthcare-inspired styles
      main.jsx                    # BrowserRouter root entry
    index.html
    package.json
  README.md
```

---

## Prerequisites

- **Node.js** (v18 or higher recommended)
- **npm**
- **PostgreSQL** (running locally with `psql` CLI or pgAdmin)

---

## Backend Setup

### 1. Install Backend Dependencies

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

### 3. Backend Environment Variables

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

```bash
npm run dev
```

*(Or `npm start` for standard mode without `nodemon`.)*

Verify the server and database connection:
- `GET http://localhost:5000/api/health` → Express server status
- `GET http://localhost:5000/api/health/db` → PostgreSQL pool connectivity

---

## Frontend Setup

### 1. Install Frontend Dependencies

Open a second terminal and navigate to `frontend/`:

```bash
cd frontend
npm install
```

### 2. Backend URL Configuration

By default, [frontend/src/api/apiClient.js](frontend/src/api/apiClient.js) targets `http://localhost:5000/api`. If your backend runs on a different port or host, create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Start the Frontend Development Server

```bash
npm run dev
```

Open the URL printed in the terminal (typically `http://localhost:5173`).

---

## Authentication (JWT Bearer Token)

1. Register a user at `/register` (or `POST /api/auth/register`).
2. Log in at `/login` (or `POST /api/auth/login`); the frontend stores the returned JWT in `localStorage` under `'token'`.
3. `apiClient.js` automatically reads `localStorage.getItem('token')` and sends `Authorization: Bearer <token>` on every protected request.
4. For manual API testing in **Postman** or **Thunder Client**, select **Bearer Token** under the **Auth** tab and paste the JWT from `POST /api/auth/login`.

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
  "password": "password123"
}
```

### Login (`POST /api/auth/login`)

```json
{
  "email": "sonam@example.com",
  "password": "password123"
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
