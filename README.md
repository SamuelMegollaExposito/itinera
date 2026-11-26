<div align="center">

# Itinera

**Plan trips together. Share real itineraries with real budgets.**

A social network and collaborative planner for trips: build a day-by-day itinerary with drag &
drop and a live map, track the budget against what you actually spend, and fork any public trip
into your own account in one click.

![Version](https://img.shields.io/badge/version-1.0.0-067e74)
![License](https://img.shields.io/badge/license-MIT-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=black)
![Fastify](https://img.shields.io/badge/Fastify-4-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white)

![Explore feed](docs/screenshots/explore.jpg)

</div>

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Data model](#data-model)
- [How a fork works](#how-a-fork-works)
- [REST API](#rest-api)
- [Development](#development)
- [Testing and CI](#testing-and-ci)
- [Project structure](#project-structure)
- [Technical decisions](#technical-decisions)

## Features

| Area                  | What you can do                                                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Explore feed**      | Browse public trips with search and filters (duration, budget, tags), a trending strip and infinite scrolling. Filters live in the URL, so links are shareable |
| **Following feed**    | Trips from the people you follow                                                                                                                               |
| **Itinerary builder** | Reorder activities within a day or drag them to another day (mouse, touch and keyboard). A map shows numbered pins and the route of each day                   |
| **Budget dashboard**  | Target vs planned vs projected, alerts per category, estimated vs actual charts, share per category and spend per day                                          |
| **Fork**              | Clone any public trip with its days and activities in a single ACID transaction. The copy credits the original author                                          |
| **Collaboration**     | Invite people as `EDITOR` or `VIEWER`. Permissions are enforced by the API                                                                                     |
| **Social**            | Likes, saved trips, comments, followers and public profiles                                                                                                    |
| **Polish**            | Dark mode (follows the OS, or pick one), skeleton loaders, empty states, optimistic updates, responsive down to 375 px, reduced-motion support                 |

<table>
  <tr>
    <td><img src="docs/screenshots/itinerary-builder.jpg" alt="Itinerary builder with drag and drop and map" /></td>
    <td><img src="docs/screenshots/budget-dark.jpg" alt="Budget dashboard in dark mode" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Itinerary builder</sub></td>
    <td align="center"><sub>Budget dashboard (dark mode)</sub></td>
  </tr>
</table>

## Quick start

Requirements: Docker with Docker Compose. That is all.

```bash
git clone <repository-url> itinera && cd itinera
docker compose up --build
```

Open **<http://localhost:8180>** and click **Try the demo account**. The database is migrated and
seeded with sample users and trips on the first start.

| Service    | URL                         | Notes                                           |
| ---------- | --------------------------- | ----------------------------------------------- |
| Web app    | `http://localhost:8180`     | nginx serves the React build and proxies `/api` |
| REST API   | `http://localhost:4100/api` | Health check: `/api/health`                     |
| PostgreSQL | `localhost:5440`            | user / password / database: `itinera`           |
| Redis      | `localhost:6390`            | Cache (the API keeps working if Redis is down)  |

Host ports avoid clashes with services you may already run. To change them, copy `.env.example`
to `.env` and edit it.

### Demo credentials

| Email              | Password       |
| ------------------ | -------------- |
| `maya@itinera.dev` | `Password123!` |

All seeded users (`maya`, `leo`, `sofia`, `kenji`, `amara`, `jonas`) share the same password.

To start again from the original seed data: `docker compose down -v && docker compose up --build`.

## Architecture

```mermaid
flowchart LR
  user([Browser])

  subgraph web["frontend container · nginx"]
    spa["React SPA<br/>static build"]
    proxy["/api reverse proxy"]
  end

  subgraph api["backend container · Fastify"]
    routes["Routes<br/>Zod validation · JWT auth"]
    services["Services<br/>use cases and permissions"]
    infra["Infrastructure<br/>Prisma · Redis client"]
  end

  db[("PostgreSQL 16")]
  cache[("Redis 7")]
  osm["OpenStreetMap<br/>tiles and Nominatim"]

  user -->|HTTPS| spa
  user -->|"/api/*"| proxy
  proxy --> routes
  routes --> services
  services --> infra
  infra --> db
  infra -. "cache-aside, fail-open" .-> cache
  user -. map tiles and place search .-> osm
```

The backend follows Clean Architecture principles: **routes** only translate HTTP (validation,
status codes), **services** hold the use cases and authorization rules, and the **infrastructure**
layer talks to PostgreSQL and Redis. Dependencies are passed in through constructors, so services
are tested with fakes or a real test database.

| Layer          | Responsibility                                                   | Examples                                     |
| -------------- | ---------------------------------------------------------------- | -------------------------------------------- |
| HTTP           | Parse and validate input with Zod, map errors to a JSON envelope | `trip.routes.ts`, `error-handler.ts`         |
| Application    | Use cases, permissions, transactions, cache invalidation         | `fork.service.ts`, `trip-access.ts`          |
| Domain helpers | Pure logic without I/O                                           | `budget.calculator.ts`, `trip-aggregates.ts` |
| Infrastructure | Database and cache clients                                       | `prisma.ts`, `redis.ts`, `cache.ts`          |

On the frontend, **server state** (trips, comments, budgets) is owned by TanStack Query (caching,
pagination, invalidation, optimistic updates); **client state** stays in components; filters live
in the URL. Heavy routes (map, charts, drag & drop) are lazy-loaded.

## Data model

```mermaid
erDiagram
  USER ||--o{ TRIP : owns
  USER ||--o{ TRIP : "is original author of"
  TRIP |o--o{ TRIP : "forked into"
  TRIP ||--o{ TRIP_DAY : has
  TRIP_DAY ||--o{ ACTIVITY : contains
  TRIP ||--o{ TRIP_COLLABORATOR : shares
  USER ||--o{ TRIP_COLLABORATOR : joins
  USER ||--o{ FOLLOW : follows
  USER ||--o{ LIKE : gives
  TRIP ||--o{ LIKE : receives
  USER ||--o{ FAVORITE : saves
  TRIP ||--o{ FAVORITE : "saved as"
  USER ||--o{ COMMENT : writes
  TRIP ||--o{ COMMENT : has

  USER {
    uuid id PK
    string email UK
    string username UK
    string password_hash
    string display_name
  }
  TRIP {
    uuid id PK
    uuid owner_id FK
    uuid forked_from_id FK "nullable"
    uuid original_author_id FK "nullable"
    string title
    string destination
    decimal target_budget
    char currency
    enum visibility "PUBLIC | PRIVATE"
    string_array tags
    int duration_days "denormalized"
    decimal estimated_total "denormalized"
    int likes_count "denormalized"
    int forks_count "denormalized"
  }
  TRIP_DAY {
    uuid id PK
    uuid trip_id FK
    int day_number "unique per trip"
    string title
  }
  ACTIVITY {
    uuid id PK
    uuid day_id FK
    string title
    enum category "FLIGHTS | ACCOMMODATION | FOOD | ACTIVITIES | TRANSPORT"
    float latitude
    float longitude
    decimal estimated_cost
    decimal actual_cost "nullable"
    int position "order within the day"
  }
  TRIP_COLLABORATOR {
    uuid trip_id PK
    uuid user_id PK
    enum role "OWNER | EDITOR | VIEWER"
  }
  FOLLOW {
    uuid follower_id PK
    uuid following_id PK
  }
  LIKE {
    uuid user_id PK
    uuid trip_id PK
  }
  FAVORITE {
    uuid user_id PK
    uuid trip_id PK
  }
  COMMENT {
    uuid id PK
    uuid trip_id FK
    uuid author_id FK
    string body
  }
```

- Money is stored as `DECIMAL(10,2)`, never as floating point.
- Counters (`likes_count`, `forks_count`, `comments_count`) and aggregates (`duration_days`,
  `estimated_total`) are denormalized so the feeds never need `COUNT(*)` or `SUM()` joins. They
  are updated in the same transaction as the change that affects them.
- Composite indexes back the feeds: `(visibility, created_at DESC, id)` for cursor pagination and
  `(visibility, likes_count DESC)` for the trending list.

## How a fork works

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant W as Web app
  participant A as API (ForkService)
  participant P as PostgreSQL
  participant R as Redis

  U->>W: Click "Fork"
  W->>A: POST /api/trips/:id/fork
  A->>P: Can this user view the trip?
  alt not visible, or own trip
    A-->>W: 404 NOT_FOUND / 400 CANNOT_FORK_OWN_TRIP
  else allowed
    A->>P: BEGIN (REPEATABLE READ)
    A->>P: Read trip, days and activities (one consistent snapshot)
    A->>P: INSERT copy (private, forked_from_id, original_author_id)
    A->>P: INSERT days and activities (actual costs reset)
    A->>P: INSERT OWNER collaborator row
    A->>P: UPDATE source forks_count = forks_count + 1
    A->>P: COMMIT (all or nothing)
    A->>R: Invalidate cached trip and feed keys
    A-->>W: 201 Created with the new trip
    W->>U: Navigate to the copy
  end
```

The whole copy is a single transaction: if any insert fails, nothing is written. `REPEATABLE
READ` guarantees that the copy is consistent even if the author edits the source at the same
moment. The copy keeps the **first** author of the chain, so a fork of a fork still credits the
original creator.

## REST API

All endpoints are prefixed with `/api`. Authenticated endpoints expect
`Authorization: Bearer <token>`. Errors always use the envelope
`{ "error": { "code", "message", "details?" } }`. Lists use cursor pagination
(`?cursor=&limit=` → `{ items, nextCursor }`).

| Method         | Path                                             | Auth     | Description                                                                                  |
| -------------- | ------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------- |
| GET            | `/health`                                        | -        | Liveness plus database and cache status                                                      |
| POST           | `/auth/register`, `/auth/login`                  | -        | Create an account / sign in (returns a JWT)                                                  |
| GET            | `/auth/me`                                       | yes      | Current account                                                                              |
| GET            | `/feed/explore`                                  | optional | Public trips (`q`, `tag`, `minDays`, `maxDays`, `minBudget`, `maxBudget`, `cursor`, `limit`) |
| GET            | `/feed/following`                                | yes      | Trips from people you follow (same filters)                                                  |
| GET            | `/feed/popular`                                  | optional | Most liked trips                                                                             |
| GET / POST     | `/trips/mine`, `/trips`                          | yes      | My trips / create a trip                                                                     |
| GET            | `/trips/:tripId`                                 | optional | Trip with days and activities                                                                |
| PATCH / DELETE | `/trips/:tripId`                                 | yes      | Update (editor) / delete (owner)                                                             |
| GET            | `/trips/:tripId/budget`                          | optional | Budget dashboard data and alerts                                                             |
| POST           | `/trips/:tripId/fork`                            | yes      | Clone a trip (ACID transaction)                                                              |
| POST           | `/trips/:tripId/days`                            | yes      | Add a day                                                                                    |
| PATCH / DELETE | `/trips/:tripId/days/:dayId`                     | yes      | Edit / delete a day                                                                          |
| POST           | `/trips/:tripId/days/:dayId/activities`          | yes      | Add an activity                                                                              |
| PUT            | `/trips/:tripId/days/:dayId/activities/order`    | yes      | Persist the drag & drop order of a day                                                       |
| PATCH / DELETE | `/trips/:tripId/activities/:activityId`          | yes      | Edit / delete an activity                                                                    |
| POST           | `/trips/:tripId/activities/:activityId/move`     | yes      | Move an activity to another day and position                                                 |
| GET / POST     | `/trips/:tripId/collaborators`                   | opt./yes | List / invite (`EDITOR`, `VIEWER`)                                                           |
| PATCH / DELETE | `/trips/:tripId/collaborators/:userId`           | yes      | Change role / remove or leave                                                                |
| POST / DELETE  | `/trips/:tripId/like`, `/trips/:tripId/favorite` | yes      | Like / save (idempotent)                                                                     |
| GET / POST     | `/trips/:tripId/comments`                        | opt./yes | List / add comments                                                                          |
| DELETE         | `/trips/:tripId/comments/:commentId`             | yes      | Delete (author or trip owner)                                                                |
| GET            | `/users/:username`, `/users/:username/trips`     | optional | Public profile and trips                                                                     |
| GET            | `/users/:username/followers`, `/following`       | -        | Social graph                                                                                 |
| POST / DELETE  | `/users/:username/follow`                        | yes      | Follow / unfollow                                                                            |
| PATCH          | `/users/me`                                      | yes      | Update own profile                                                                           |
| GET            | `/users/me/favorites`                            | yes      | Saved trips                                                                                  |

Permission matrix for a trip:

| Action                                 | Anyone (public trip) | Viewer | Editor | Owner |
| -------------------------------------- | :------------------: | :----: | :----: | :---: |
| Read trip, budget, comments            |          ✓           |   ✓    |   ✓    |   ✓   |
| Edit days, activities and trip details |                      |        |   ✓    |   ✓   |
| Invite, change roles, publish          |                      |        |        |   ✓   |
| Delete the trip                        |                      |        |        |   ✓   |

Private trips are invisible (`404`, not `403`) to anyone who is not a collaborator, so their
existence is not leaked.

## Development

The databases run in Docker; the apps run on the host with hot reload.

```bash
docker compose up -d postgres redis

# API on http://localhost:4100
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy && npm run db:seed
npm run dev

# Web app on http://localhost:5173 (proxies /api to the API)
cd ../frontend
cp .env.example .env
npm install
npm run dev
```

| Command (in `backend/` or `frontend/`) | What it does                         |
| -------------------------------------- | ------------------------------------ |
| `npm run dev`                          | Start with hot reload                |
| `npm run lint` / `npm run format`      | ESLint / Prettier                    |
| `npm run typecheck`                    | TypeScript without emitting files    |
| `npm test`                             | Vitest                               |
| `npm run build`                        | Production build                     |
| `npm run db:reseed` (backend)          | Wipe and reseed the development data |

## Testing and CI

```bash
# Backend: unit tests, HTTP tests with Supertest (integration tests are skipped)
cd backend && npm test

# Backend with integration tests against a real PostgreSQL database
docker compose exec postgres createdb -U itinera itinera_test
TEST_DATABASE_URL="postgresql://itinera:itinera@localhost:5440/itinera_test?schema=public" npm test

# Frontend: Vitest + Testing Library (jsdom)
cd frontend && npm test
```

| Suite    | Tests | Covers                                                                                                                                 |
| -------- | ----: | -------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  |    54 | Auth, budget calculator, permission policy, cache, pagination, and an end-to-end API suite (fork, drag & drop ordering, feeds, social) |
| Frontend |    27 | API client, drag & drop board logic, formatting, theme resolution, key components                                                      |

**GitHub Actions** (`.github/workflows/ci.yml`) runs on every push and pull request:

```mermaid
flowchart LR
  push([push / pull request]) --> backend & frontend
  backend["backend<br/>lint · format · typecheck<br/>tests with PostgreSQL service · build"] --> docker
  frontend["frontend<br/>lint · format · tests<br/>typecheck + build"] --> docker
  docker["docker<br/>docker compose build"]
```

## Project structure

```text
itinera/
├── .github/workflows/ci.yml    CI pipeline
├── docker-compose.yml          postgres · redis · backend · frontend
├── backend/
│   ├── prisma/                 schema and migrations
│   ├── src/
│   │   ├── config/             environment validation (Zod)
│   │   ├── infrastructure/     Prisma and Redis clients
│   │   ├── modules/            auth · feed · trips · budget · social · users · health
│   │   ├── plugins/            JWT authentication
│   │   ├── shared/             errors, cache, pagination
│   │   └── database/seed/      demo data
│   └── tests/                  unit, HTTP and integration tests
├── frontend/
│   ├── src/
│   │   ├── api/                typed client, endpoints, query keys
│   │   ├── auth/ theme/        session and colour theme providers
│   │   ├── components/         ui · layout · trips · itinerary · budget · social
│   │   ├── lib/                pure helpers (formatting, drag & drop board)
│   │   └── pages/              routes
│   ├── nginx.conf              static hosting and /api proxy
│   └── Dockerfile              Node build stage → nginx
└── docs/screenshots/
```

## Technical decisions

| Decision                     | Why                                                                                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Fastify + Zod                | Fast, schema-first validation with types inferred from the same schema                               |
| Prisma + PostgreSQL          | Type-safe queries, versioned migrations, real transactions and `DECIMAL` money                       |
| Redis cache-aside, fail-open | Feeds and trips are read far more than written; if Redis fails the API still answers from PostgreSQL |
| Versioned feed cache keys    | Invalidating every feed page is one `INCR`, not a scan of keys                                       |
| Cursor pagination            | Stable results while new trips are published, and constant cost per page                             |
| TanStack Query               | Server state with caching, deduplication, infinite queries and optimistic updates                    |
| @dnd-kit                     | Accessible drag & drop (keyboard and touch) across several lists                                     |
| Leaflet + OpenStreetMap      | Free maps without API keys                                                                           |
| CSS-variable colour tokens   | One set of classes for both themes; dark mode changes variables, not components                      |
| nginx reverse proxy          | One origin for the browser: no CORS in production, the API is not exposed separately                 |

## License

[MIT](LICENSE)
