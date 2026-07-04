# Course Booking API

A production-quality REST API for a course booking platform, built with **Node.js**, **Express**, and **MongoDB (Mongoose)**. Designed as a portfolio project to demonstrate clean architecture, security best practices, and real-world engineering decisions — not just a CRUD toy app.

---

## Highlights

- **JWT authentication** with short-lived access tokens + long-lived refresh tokens, with **refresh-token rotation** (replaying a used refresh token invalidates the user's entire token family — detecting theft).
- **Role-based access control** (`student`, `instructor`, `admin`) implemented as composable Express middleware.
- **Atomic capacity-checked enrollments** — overbooking is prevented at the database level using a `findOneAndUpdate` guard clause (`enrolledCount < capacity`), so concurrent requests cannot race past the check.
- **Centralized error handling** — controllers and services throw typed errors (`NotFoundError`, `ValidationError`, `ConflictError`, …) which a single error middleware maps onto a uniform response envelope.
- **Zod validation** of every request body, query string, and path param.
- **Rate limiting** on the login endpoint (per IP+email) and a global limiter on the whole API.
- **Pagination, filtering, sorting, and search** on the course listing endpoint with a clean `meta.pagination` block.
- **Swagger / OpenAPI** documentation served at `/api-docs`.
- **Integration tests** (23 tests across auth, courses, enrollments, reviews) using `supertest` + an in-memory MongoDB.
- **Docker + docker-compose** — one command spins up the API and MongoDB together.

---

## Tech Stack

| Concern             | Choice                                   |
| ------------------- | ---------------------------------------- |
| Runtime             | Node.js 20                               |
| Web framework       | Express 4                                |
| ODM                 | Mongoose 8                               |
| Auth                | `jsonwebtoken` (JWT, HS256)              |
| Validation          | Zod 3                                    |
| Password hashing    | bcrypt (12 rounds)                       |
| Rate limiting       | `express-rate-limit`                     |
| Security headers    | `helmet`                                 |
| API docs            | `swagger-jsdoc` + `swagger-ui-express`   |
| Tests               | Jest + Supertest + `mongodb-memory-server` |
| Containerization    | Docker (multi-stage), docker-compose     |

---

## Project Structure

```
src/
  config/         # env loading, mongoose connection
  models/         # Mongoose schemas (User, Course, Enrollment, Review)
  controllers/    # Thin HTTP handlers — extract inputs, call service, format response
  routes/         # Express routers + inline Swagger @openapi docs
  middlewares/    # auth, RBAC, validation, rate limiting, centralized error handler
  services/       # Business logic — the only place DB writes happen
  utils/          # ApiError hierarchy, response formatters, JWT helpers
  validators/     # Zod schemas
  docs/           # Swagger component schemas
  app.js          # Express app configuration (no listen() — tests import this)
  server.js       # Connects to Mongo, calls app.listen()
tests/            # Jest integration tests + in-memory Mongo setup
scripts/          # seed-admin.js — bootstrap the first admin user
Dockerfile        # Multi-stage build
docker-compose.yml
.env.example
```

### Architectural decisions

- **Services own business logic.** Controllers are intentionally thin so the same business rules can be reused by a future GraphQL resolver, CLI, or job runner. Controllers never call `Mongoose` directly.
- **App vs. server split.** `app.js` exports the configured Express app *without* calling `listen()`. `server.js` is the only entry point that connects to Mongo and binds a port. This is what lets Supertest import the app for integration tests without binding a port or requiring a live database.
- **Typed errors.** Every recoverable error condition is an `ApiError` subclass. The centralized error middleware normalizes them — plus Mongoose duplicate-key / cast / validation errors and JWT errors — into the same response envelope. Controllers never write `res.status(500).json(...)`.
- **Atomic capacity check.** See `src/services/enrollment.service.js`. Two concurrent enrollment requests can't both pass the check because the increment is part of the same `findOneAndUpdate` query that enforces `enrolledCount < capacity`.
- **Refresh-token rotation.** Each refresh issues a new jti and adds it to the user's allowlist; the consumed jti is removed. If a replayed token is presented, we infer theft and invalidate the whole family.
- **No password leakage.** The User schema sets `password: { select: false }` and strips `password` + `refreshTokens` in `toJSON`. Password comparison uses bcrypt's constant-time `compare`.

---

## Prerequisites

- Node.js 20+
- MongoDB 5+ (or use Docker — see below)
- npm 10+

---

## Setup (local dev)

```bash
# 1. Clone & install
git clone <your-repo-url> course-booking-api
cd course-booking-api
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET to long random strings:
#   openssl rand -hex 32

# 3. Make sure MongoDB is running locally, OR just use Docker (next section).

# 4. (Optional) Bootstrap the first admin user
node scripts/seed-admin.js
#    Override with env vars: SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME

# 5. Run the dev server
npm run dev
# API: http://localhost:3000/api
# Docs: http://localhost:3000/api-docs
```

---

## Setup (Docker)

```bash
# 1. Set secrets (optional — compose has dev defaults)
export JWT_ACCESS_SECRET=$(openssl rand -hex 32)
export JWT_REFRESH_SECRET=$(openssl rand -hex 32)

# 2. Build & start both containers (API + MongoDB)
docker compose up --build

# API: http://localhost:3000/api
# Docs: http://localhost:3000/api-docs
# Mongo: localhost:27017 (data persisted in the `mongo_data` volume)
```

To stop: `docker compose down`. To wipe the DB volume: `docker compose down -v`.

---

## Environment Variables

See [`.env.example`](./.env.example) for the full list with comments. Highlights:

| Variable                  | Description                                  | Default                                |
| ------------------------- | -------------------------------------------- | -------------------------------------- |
| `NODE_ENV`                | `development` / `production` / `test`        | `development`                          |
| `PORT`                    | HTTP port                                    | `3000`                                 |
| `MONGODB_URI`             | Mongo connection string                      | `mongodb://127.0.0.1:27017/...`        |
| `JWT_ACCESS_SECRET`       | HS256 secret for access tokens (required in prod) | —                                  |
| `JWT_REFRESH_SECRET`      | HS256 secret for refresh tokens (required in prod) | —                                  |
| `JWT_ACCESS_TTL`          | Access token lifetime                        | `15m`                                  |
| `JWT_REFRESH_TTL`         | Refresh token lifetime                       | `7d`                                   |
| `COOKIE_SECURE`           | `true` to send refresh cookie only over HTTPS | `false`                              |
| `CORS_ORIGIN`             | Comma-separated allowed origins              | `*`                                    |
| `LOGIN_RATE_LIMIT_MAX`    | Max login attempts per window per IP+email   | `10`                                   |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Login rate-limit window                    | `900000` (15 min)                      |

---

## API Reference

Interactive Swagger UI is available at **`/api-docs`** once the server is running.

### Auth

| Method | Path                  | Auth              | Description                              |
| ------ | --------------------- | ----------------- | ---------------------------------------- |
| POST   | `/api/auth/register`  | —                 | Register (student or instructor)         |
| POST   | `/api/auth/login`     | — (rate-limited)  | Login, returns access + refresh tokens   |
| POST   | `/api/auth/refresh`   | —                 | Exchange refresh token for a new pair    |
| POST   | `/api/auth/logout`    | Bearer            | Revoke all refresh tokens for the user   |
| GET    | `/api/auth/me`        | Bearer            | Current user profile                     |

### Courses

| Method | Path                          | Auth                          | Description                                       |
| ------ | ----------------------------- | ----------------------------- | ------------------------------------------------- |
| GET    | `/api/courses`                | —                             | List (paginated, filter, sort, search)            |
| GET    | `/api/courses/:id`            | —                             | Get one                                           |
| POST   | `/api/courses`                | instructor, admin             | Create                                            |
| PUT    | `/api/courses/:id`            | owner instructor, admin       | Update                                            |
| DELETE | `/api/courses/:id`            | owner instructor, admin       | Delete (cancels active enrollments)               |

### Enrollments

| Method | Path                              | Auth            | Description                                       |
| ------ | --------------------------------- | --------------- | ------------------------------------------------- |
| POST   | `/api/enrollments`                | student         | Enroll (atomic capacity check)                    |
| GET    | `/api/enrollments/me`             | any             | List the current user's enrollments               |
| PATCH  | `/api/enrollments/:id/status`     | admin           | Update status / paymentStatus                     |

### Reviews

| Method | Path                              | Auth            | Description                                       |
| ------ | --------------------------------- | --------------- | ------------------------------------------------- |
| GET    | `/api/courses/:id/reviews`        | —               | List reviews for a course (paginated)             |
| POST   | `/api/courses/:id/reviews`        | student         | Create review (only if confirmed-enrolled)        |

### Response Envelope

Every response uses the same shape:

```json
// success
{ "success": true, "data": { ... }, "meta": { "pagination": { ... } } }

// error
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Course not found (id: ...)", "requestId": "abc12345" } }
```

---

## Testing

Tests are hermetic — they spin up an **in-memory MongoDB** via `mongodb-memory-server`, so no Docker or local Mongo is required.

```bash
npm test                # run all tests once
npm run test:watch      # watch mode
npm run test:coverage   # with coverage report
```

Test coverage at a glance:

- `tests/auth.test.js` — register, login, refresh-token rotation, `/me`, RBAC on protected routes
- `tests/course.test.js` — CRUD, RBAC (instructor vs student vs admin), pagination/filter/search, 404 handling
- `tests/enrollment.test.js` — happy path, double-enrollment prevention, **concurrent overbooking race test**, admin status update with capacity sync
- `tests/review.test.js` — confirmed-enrollment check, one-review-per-course, rating validation, paginated listing

---

## Security Notes

- Passwords hashed with bcrypt (12 rounds); never selected by default; never serialized in responses.
- Access tokens are short-lived (15 min default); refresh tokens are rotated on every use.
- Login endpoint is rate-limited per IP+email to resist brute-force attacks.
- `helmet` sets a sensible baseline of security headers; CORS is configurable via env.
- `ApiError` subclasses mark operational vs. programmer errors; programmer errors never leak stack traces in production.
- Mongoose `strictQuery` is enabled to prevent query injection via unexpected query params.

---

## Possible Next Steps

- Add an email service + email verification flow on registration.
- Add Stripe integration for paid enrollments (currently `paymentStatus` is set manually by admins).
- Add an audit log of admin actions.
- Add an OpenAPI-generated client SDK (e.g. via `openapi-typescript-codegen`).
- Add Prometheus metrics endpoint + structured logging (pino).
- Add CI (GitHub Actions) to run tests on every PR.

---

## License

MIT.
"# course-booking-api" 
"# course-booking-api" 
