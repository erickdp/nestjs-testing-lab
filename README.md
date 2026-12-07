# NestJS Testing Lab

## About the project

A small NestJS REST API for practising testing: unit tests, e2e tests against a real PostgreSQL database, and e2e tests that fake an external HTTP API. It manages users, and each user has a list of Pokémon whose names come from [PokéAPI](https://pokeapi.co).

## App Running on

- [SWAGGER](https://infinite-falls-03295-a1481db143a6.herokuapp.com/api)

## Badges

- [![CircleCI](https://dl.circleci.com/status-badge/img/gh/erickdp/nestjs-testing-lab/tree/main.svg?style=svg&circle-token=CCIPRJ_LLc9Ti9AbnLEbrPg5YQt5y_fc80bc02c5da2090178d6a53671d37563c00374a)](https://dl.circleci.com/status-badge/redirect/gh/erickdp/nestjs-testing-lab/tree/main)

- [![Coverage Status](https://coveralls.io/repos/github/erickdp/nestjs-testing-lab/badge.svg?branch=main)](https://coveralls.io/github/erickdp/nestjs-testing-lab?branch=main)

## Features

- User CRUD (create, list, find by id, replace, delete) stored in PostgreSQL.
- Pokémon names resolved from PokéAPI when users are read.
- Input validation with `class-validator`.
- OpenAPI docs with Swagger UI.
- Seed script with 5 sample users.
- Unit tests and e2e tests run by Vitest, locally or in Docker.

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/)
- [Docker Compose](https://docs.docker.com/compose/install/) v2 (`docker compose`)
- Free ports on the host: `3001` (app) and `5432` (PostgreSQL). The ports can be changed in `.env` (`PORT`, `POSTGRES_PORT`).
- To run without Docker: [Bun](https://bun.sh) 1.x.

## Environment configuration

```bash
# app settings: set POSTGRES_PASSWORD and the same password in DATABASE_URL
cp -n .env.example .env

# test settings: use the same user and password as .env, keep POSTGRES_DB=testing_lab_test and DATABASE_URL ending in /testing_lab_test
cp -n .env-test.example .env-test
```

| Variable            | Used for                                    | Example                     |
| ------------------- | ------------------------------------------- | --------------------------- |
| `PORT`              | App port (optional, default `3001`)         | `3001`                      |
| `DATABASE_URL`      | App connection string (Docker sets the host to `postgres`) | `postgresql://testing_lab:change-me@localhost:5432/testing_lab` |
| `POSTGRES_USER`     | User the postgres container creates         | `testing_lab`               |
| `POSTGRES_PASSWORD` | Password the postgres container sets        | `change-me`                 |
| `POSTGRES_DB`       | Database the postgres container creates     | `testing_lab`               |
| `POSTGRES_PORT`     | Host port for PostgreSQL (optional, default `5432`) | `5432`              |
| `POKEAPI_URL`       | PokéAPI base URL, **required**              | `https://pokeapi.co/api/v2` |

The env files are never copied into the image (`.dockerignore` excludes them). Docker Compose passes their values as environment variables when the containers start.

The e2e tests refuse to run if `DATABASE_URL` in `.env-test` does not point to the `testing_lab_test` database, because they clear that database.

## How to run the app

Give the scripts permission to execute (once):

```bash
chmod +x scripts/*.sh
```

Run the app (rebuilds the image and recreates the containers, then waits until they are healthy):

```bash
./scripts/run-app.sh
# same as: docker compose up -d --build --force-recreate --wait
```

The app runs on http://localhost:3001 and Swagger UI on http://localhost:3001/api.

Run all tests (unit and e2e) in Docker, against a throwaway database that is removed afterwards:

```bash
./scripts/run-tests.sh
# same as: docker compose -f compose-test.yml up --build --force-recreate --abort-on-container-exit --exit-code-from tests
#          docker compose -f compose-test.yml down -v
```

Other commands:

```bash
docker compose logs -f api        # follow app logs
docker compose down               # stop, keep the data
docker compose down -v            # stop and DELETE the data permanently
docker compose exec api bun run seed   # DELETES all users, then creates 5 samples
```

Without Docker (PostgreSQL still needed: `docker compose up -d --wait postgres`):

```bash
bun install
bun run start:dev   # watch mode
bun run test        # unit tests
bun run test:e2e    # e2e tests
```

## Routes

- [Local Swagger](http://localhost:3001/api)

| Method   | Path         | Description                                  |
| -------- | ------------ | -------------------------------------------- |
| `GET`    | `/`          | Sample hello route                           |
| `POST`   | `/users`     | Create a user (`400` on invalid input)       |
| `GET`    | `/users`     | List users with Pokémon names (`502` if PokéAPI fails) |
| `GET`    | `/users/:id` | Find a user (`404`, `502`)                   |
| `PUT`    | `/users/:id` | Replace a user (`400`, `404`)                |
| `DELETE` | `/users/:id` | Delete a user, `204` (`404`)                 |
| `GET`    | `/api`       | Swagger UI                                   |
| `GET`    | `/api-json`  | OpenAPI document                             |

User body:

```json
{
  "name": "Ash",
  "email": "ash@example.com",
  "password": "pikachu123",
  "pokemons": [25, 1]
}
```

## Areas to improve

- Multi-stage Docker build: the image keeps dev dependencies and the source code.
- Replace TypeORM `synchronize` with migrations before storing data worth keeping.
- Cache PokéAPI responses; every read calls it once per Pokémon.
- A dedicated health endpoint (`@nestjs/terminus`) instead of checking `/`.
- Docker secrets or a secrets manager for production credentials.

## Errors to be fixed

- `test/user.e2e-spec.ts:85`: TypeScript error TS2322 (`Test` is not assignable to `Awaitable<void>`). Tests pass, but `bun run lint` and `bun run build` do not catch it; only `bunx tsc --noEmit` does.
- Passwords are stored and returned in plain text, on purpose for this lab. Never use real passwords.
- `synchronize: true` can drop columns and their data when entities change.

## Techs

- [NestJS](https://nestjs.com) 12, TypeScript, ESM
- [Bun](https://bun.sh) runtime and package manager
- PostgreSQL 17 with [TypeORM](https://typeorm.io)
- `class-validator` / `class-transformer`, `@nestjs/swagger`
- [Vitest](https://vitest.dev), Supertest
- Oxlint, Prettier
- Docker (`oven/bun:1-alpine`), Docker Compose

## Decisions made

- **Repository abstraction**: the service depends on an abstract `UserRepository`; the TypeORM implementation can be swapped (e.g. in-memory for tests).
- **Pokémon as IDs**: users store Pokémon IDs (`integer[]`); names are resolved from PokéAPI on read, with no local Pokémon table.
- **`POKEAPI_URL` is required**: the app does not start without it, so no environment calls the real API by accident.
- **Separate test database**: e2e tests use `testing_lab_test` and check its name before connecting, so they never clear app data.
- **Fake HTTP in e2e**: PokéAPI is replaced by a local fake, so tests are deterministic and work offline.
- **Alpine base image**: the smallest of the official Bun images (530 MB vs 708 MB for the default).
- **Config at runtime**: env files stay out of the image; Compose injects them, and environment variables override `.env-test` so the test container can point at its own database.
- **Throwaway test database**: `compose-test.yml` keeps PostgreSQL data in `tmpfs` and removes everything after the run.
