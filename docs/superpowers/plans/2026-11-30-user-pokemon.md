# User Passwords and Pokémon Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Save plaintext passwords and Pokémon IDs, return Pokémon names on reads, and seed 5 users.

**Architecture:** `TypeOrmUserRepository` reads users from Postgres and gets Pokémon names from one concrete `PokemonClient`. `UserService` only uses `UserRepository`. There is no Pokémon service or module. Integration tests run the real client against a local `node:http` server.

**Tech Stack:** NestJS 12, TypeORM 1, PostgreSQL 17, class-validator, Vitest, Bun

**Spec:** `docs/superpowers/specs/2026-11-30-user-pokemon-design.md`

## Global Constraints

- No new dependencies, worktrees, hashing, migrations, retries or caching between requests.
- Tests never call the real PokéAPI.
- Relative imports end in `.js`.
- Do not commit unless the user asks. Leave `.env` and `.atl/` alone.
- The user approved dropping only `users`, once, in the development and `testing_lab_test` databases. Do not delete Docker volumes or other tables.

## Review Focus

- Numeric strings, fractions, `null`, `0`, and 2147483648 as IDs: `400`, with nothing saved (Task 1).
- PUT changes the password and Pokémon IDs in Postgres, not just in the response (Task 1).
- Response headers arrive but the body stalls: `502` after about 3 seconds (Task 2).
- `POKEAPI_URL` ends in `/`: requests still use `/pokemon/25`, without a double slash (Task 2).
- The seed fails partway through: existing users are kept (Task 3).

---

### Task 1: Save passwords and Pokémon IDs

**Files:**
- Modify: `src/user/user.ts`, `src/user/user.entity.ts`, `src/user/typeorm-user.repository.ts`, `src/user/dto/user-input.dto.ts`, `src/user/dto/user-response.dto.ts`, `src/database/database.options.ts`, `README.md`
- Delete: `src/database/migrations/1795824000000-create-users.ts`
- Test: `src/user/user.service.spec.ts`, `test/user.e2e-spec.ts`

**Interfaces:**
- Produces: `User { id: string; name: string; email: string; password: string; pokemons: number[] }`. `UserInputDto` and `UserResponseDto` gain the same two fields. At the end of this task, every endpoint that returns users returns IDs.

- [ ] **Step 1: Record the baseline.** Run `bun run test`, `bun run test:e2e`, `bun run lint`, `bun run build`, and `bunx tsc --noEmit -p tsconfig.json`. Record existing failures, including whether the known TS2322 error in `test/user.e2e-spec.ts` is still there.

- [ ] **Step 2: Write the failing tests.** Add `password: 'pikachu123', pokemons: [25, 1]` to valid inputs and user fixtures, including replacements and both unit test objects. Keep the existing assertions. Add these e2e tests:
  - `rejects invalid passwords and Pokémon IDs on POST and PUT`: test each value below, plus each field missing. Expect `400`, and check with a direct SQL query that the saved row is unchanged.
    - `password`: `''`, `123`, `null`, `'a\0b'`
    - `pokemons`: `[]`, `25`, `null`, `[25, 25]`, `['25']`, `[1.5]`, `[null]`, `[0]`, `[-1]`, `[2147483648]`
  - `saves replaced passwords and Pokémon IDs`: PUT `{ ...input, password: 'changed', pokemons: [4, 25] }`, then check the response and this stored row:

```ts
expect(
  await app
    .get(DataSource)
    .query('SELECT password, pokemons FROM users WHERE id = $1', [user.id]),
).toEqual([{ password: 'changed', pokemons: [4, 25] }]);
```

- [ ] **Step 3: Check that they fail.** Run `bun run test:e2e`. Expected: the new tests fail because the fields are dropped or the columns do not exist.

- [ ] **Step 4: Implement the fields.**
  - Entity columns: `@Column('text') password: string` and `@Column('integer', { array: true }) pokemons: number[]`.
  - `TypeOrmUserRepository.update` also writes `password` and `pokemons`.
  - Password validation: `IsString`, `IsNotEmpty`, and the existing null character check, moved into one shared decorator in the same file. Its message uses the property name. Do not trim passwords.
  - ID validation: `IsArray`, `ArrayNotEmpty`, `ArrayUnique`, and `IsInt`, `Min(1)`, `Max(2147483647)` with `{ each: true }`.
  - Add Swagger descriptions and examples in the existing comment style, using `[25, 1]` for IDs.

- [ ] **Step 5: Replace the migration.** Delete it, remove `migrations` and `migrationsRun`, and set `synchronize: true` with this comment: `// shortcut: synchronize can drop columns and their data, return to migrations before storing data worth keeping`. In the README, replace the migration instructions with the same warning.

- [ ] **Step 6: Drop the old tables once.** First make sure no development server for this app is running; if one is, ask the user to stop it. For the configured development database and then `testing_lab_test`, run these through `docker compose exec -T postgres psql`, without printing credentials:
  1. Run `SELECT current_database()` and `SELECT count(*) FROM users`. Stop if the database name is not the expected one, or if the development name is `testing_lab_test`. If `users` does not exist, there is nothing to drop in that database.
  2. Run `DROP TABLE users`, without `CASCADE`. Stop if it fails.

- [ ] **Step 7: Check that they pass.** Run `bun run test && bun run test:e2e`. Expected: all pass, and TypeORM has recreated the table in the test database.

### Task 2: Return Pokémon names from PokéAPI

**Files:**
- Create: `src/user/pokemon.client.ts`, `src/user/dto/user-with-pokemon-names.dto.ts`, `test/fake-pokeapi.ts`
- Modify: `src/user/user.ts`, `src/user/user.repository.ts`, `src/user/typeorm-user.repository.ts`, `src/user/user.service.ts` (return types only), `src/user/user.controller.ts`, `src/user/user.module.ts`, `.env.example`, `README.md`
- Test: `src/user/user.service.spec.ts`, `test/user.e2e-spec.ts`, `test/app.e2e-spec.ts`

**Interfaces:**
- Consumes: `User` from Task 1.
- Produces:
  - `@Injectable() class PokemonClient { findName(id: number): Promise<string> }`
  - `type UserWithPokemonNames = Omit<User, 'pokemons'> & { pokemons: string[] }`, returned by `findAll` and `findById` in `UserRepository` and `UserService` (`findById` in the repository can also return `undefined`)
  - `UserWithPokemonNamesDto`, with the same fields, returned by both GET endpoints
  - `startFakePokeApi(): Promise<{ url: string; requests: string[]; respond(path: string, handler: RequestListener): void; reset(): void; close(): Promise<void> }>`

- [ ] **Step 1: Write the fake server.** Listen on `127.0.0.1`, port `0`. By default, `/pokemon/1`, `/pokemon/4`, and `/pokemon/25` return `{ name }` with `bulbasaur`, `charmander`, and `pikachu`; other paths return `404`. Log every request path. `respond` overrides one path. `reset` clears overrides and the log. `close` also closes open connections, so stalled responses cannot hang the tests. In both e2e files, start it and set `process.env.POKEAPI_URL` before creating the app. Afterwards, close it and restore the previous value. Reset it before each user test.

- [ ] **Step 2: Write the failing tests.** Update GET assertions to expect `['pikachu', 'bulbasaur']`; POST and PUT still expect `[25, 1]`. In the unit tests, `findAll` and `findById` repository mocks return names; the service needs no client mock. Add these e2e tests:
  - `fetches each distinct Pokémon once and keeps saved order`: create users with `[25, 1]` and `[1, 25]`, clear the request log with `reset()`, then call `GET /users`:

```ts
expect(body.map((user) => user.pokemons)).toEqual([
  ['pikachu', 'bulbasaur'],
  ['bulbasaur', 'pikachu'],
]);
expect(pokeApi.requests.toSorted()).toEqual(['/pokemon/1', '/pokemon/25']);
```

  - `does not call PokéAPI for writes, a missing user, or an empty list`: check each case separately with `expect(pokeApi.requests).toEqual([])`.
  - `accepts a base URL with a trailing slash`: create the app with `${pokeApi.url}/` and check that the request log is `['/pokemon/25']`. Restore the URL afterwards.
  - `returns 502 when PokéAPI fails: %s`: check both GET endpoints for upstream 404, upstream 500, a destroyed socket, invalid JSON, `null`, `{}`, `{ name: 25 }`, and `{ name: '' }`.
  - `returns 502 when PokéAPI times out: %s`: check both GET endpoints when no headers arrive, and when headers arrive but the body stalls. Give each test 10 seconds, and expect each response to take from 2.5 to 5 seconds.

- [ ] **Step 3: Check that they fail.** Run `bun run test && bun run test:e2e`, then run `bun run test:e2e` separately if the unit tests stop the first command. Expected: failures because reads still return IDs and do not call the fake server.

- [ ] **Step 4: Implement the client.** Read `POKEAPI_URL` when the client is created, throw `POKEAPI_URL is required` if it is missing or empty, and remove trailing slashes. Call `fetch` on `/pokemon/{id}` with `AbortSignal.timeout(3000)`, and read the body under the same signal. Turn every failure, including an invalid or empty name, into `BadGatewayException('PokéAPI request failed')` with the original error as its `cause` when there is one.

- [ ] **Step 5: Use it for reads.** Inject `PokemonClient` into `TypeOrmUserRepository`. Its `findAll` and `findById` collect distinct IDs with a `Set`, call `findName` for them with `Promise.all`, and map names back in saved order. `findById` checks that the user exists first. `save`, `update` and `delete` do not use the client. `UserService` only changes its return types. Add this comment above the requests: `// shortcut: unpaginated users and unbounded parallel requests, add pagination and a concurrency limit as data grows`. In `UserModule`, add `PokemonClient` to `providers`. Return the new DTO from both GET endpoints and add `@throws {502} PokéAPI request failed.` to their comments. Add `POKEAPI_URL=https://pokeapi.co/api/v2` to `.env.example`. In the README, say that GET calls PokéAPI and the e2e tests use a local fake.

- [ ] **Step 6: Check that they pass.** Run `bun run test && bun run test:e2e`. Expected: all pass without calling the real PokéAPI.

### Task 3: Seed 5 users

**Files:**
- Create: `src/database/seed-users.ts`, `src/database/seed.ts`
- Modify: `package.json`, `README.md`
- Test: `test/seed.e2e-spec.ts`

**Interfaces:**
- Consumes: `User`, `UserEntity`, and `databaseOptions`.
- Produces: `sampleUsers: User[]` and `seedUsers(dataSource: DataSource, users: User[] = sampleUsers): Promise<void>`.

- [ ] **Step 1: Write the failing tests.** Connect with `databaseOptions`. Before any write, throw unless `SELECT current_database()` returns `testDatabase`. Clear `users` before each test and close the connection afterwards. Add these tests:
  - `replaces all users with the same five users on every run`: insert a different user, then run the seed twice. After each run, check that the table has exactly the `sampleUsers` rows, ignoring order. Also check that there are 5 and that each has a password and at least one Pokémon ID.
  - `keeps existing users when seeding fails`: insert a user, then call `seedUsers` with two users that share an ID. Expect it to reject, and check that the original user is unchanged.

- [ ] **Step 2: Check that they fail.** Run `bun run test:e2e test/seed.e2e-spec.ts`. Expected: FAIL because `seed-users.ts` does not exist.

- [ ] **Step 3: Implement the seed.** Use 5 fixed, lowercase UUIDs that pass `isUUID`, `example.com` email addresses, made-up passwords, and 2 or 3 Pokémon IDs from 1 to 151 per user. In one `dataSource.transaction`, delete all users and then insert copies of `users`, because TypeORM changes the objects it inserts. `seed.ts` connects with `databaseOptions`, calls `seedUsers`, and always closes the connection; errors must make the command fail. Add `"seed": "bun src/database/seed.ts"` to `package.json`. In the README, document `bun run seed` and warn that it **deletes all users** in the configured database.

- [ ] **Step 4: Check that they pass.** Run `bun run test:e2e test/seed.e2e-spec.ts`. Expected: both tests pass.

- [ ] **Step 5: Create the development users.** Check the configured development database name again, confirm it is not `testing_lab_test`, then run `bun run seed`. Expected: exit code 0, and `SELECT count(*) FROM users` returns `5` in that database.

- [ ] **Step 6: Check everything.** Run `bun run test`, `bun run test:e2e`, `bun run lint`, `bun run build`, `bunx tsc --noEmit -p tsconfig.json`, and `bunx prettier --check` on the changed TypeScript files. Compare the results with the baseline: there should be no new failures. Start the built app on a free port with `POKEAPI_URL` set to the fake server, check in `/api-json` that POST and PUT return integer arrays and both GET endpoints return string arrays, then stop both processes. Check that the development database still has 5 users, and review `git status --short` and `git diff --stat`.
