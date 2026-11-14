# Itinera

A social network and collaborative planner for trips, itineraries and budgets.

> Work in progress. A full portfolio README ships with `v1.0.0`.

## Quick start

```bash
cp .env.example .env
docker compose up --build
```

| Service  | URL                                                       |
| -------- | --------------------------------------------------------- |
| Web app  | `http://localhost:8180`                                   |
| REST API | `http://localhost:4100/api` (health check: `/api/health`) |

The web container (nginx) serves the React build and proxies `/api` to the backend, so the
browser only ever talks to one origin.

### Frontend development

```bash
cd frontend
cp .env.example .env
npm install
npm run dev        # http://localhost:5173, proxies /api to http://localhost:4100
```

Stack: React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router, @dnd-kit
(drag & drop), react-leaflet + OpenStreetMap (maps), Recharts (budget charts), Lucide icons.

### Demo credentials

| Email              | Password       |
| ------------------ | -------------- |
| `maya@itinera.dev` | `Password123!` |

All seeded users (`maya`, `leo`, `sofia`, `kenji`, `amara`, `jonas`) share the same password.

## REST API (v0.2.0)

All endpoints are prefixed with `/api`. Authenticated endpoints expect `Authorization: Bearer <token>`.
Errors always use the envelope `{ "error": { "code", "message", "details?" } }`.

| Method         | Path                                             | Auth     | Description                                                                                  |
| -------------- | ------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------- |
| POST           | `/auth/register`, `/auth/login`                  | -        | Create an account / sign in                                                                  |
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
| PUT            | `/trips/:tripId/days/:dayId/activities/order`    | yes      | Persist drag & drop order                                                                    |
| PATCH / DELETE | `/trips/:tripId/activities/:activityId`          | yes      | Edit / delete an activity                                                                    |
| POST           | `/trips/:tripId/activities/:activityId/move`     | yes      | Move an activity to another day                                                              |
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

## Tests

```bash
cd backend
npm test                                    # unit tests (integration tests are skipped)
docker compose exec postgres createdb -U itinera itinera_test
TEST_DATABASE_URL="postgresql://itinera:itinera@localhost:5440/itinera_test?schema=public" npm test

cd ../frontend
npm test                                    # Vitest + Testing Library (jsdom)
```
