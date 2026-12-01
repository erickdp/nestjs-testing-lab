# User passwords and Pokémon: design

Status: approved

## Intent

Practice integration testing around an external API. This iteration also shows insecure password handling on purpose; the next iteration will add security.

## Decided by the user

- Add a password to users, stored without hashing.
- Associate a list of Pokémon with every user.
- The find and find-all endpoints request each Pokémon from PokéAPI by its saved ID and return only its name. This replaces the original request for further information.
- Remove the existing users and create 5 with the new attributes. Do not use migrations.
- Focus on integration testing, with no dependency on external APIs. Interpretation: the app calls PokéAPI; tests never do.
- Use a local fake HTTP server in the tests (approach B).
- Do not add a Pokémon service or module. A client holds the PokéAPI logic, and the user repository uses it.

## Approaches

- **A. Override the client with a fake:** simpler, but skips the real HTTP client code.
- **B. Local fake HTTP server (chosen by the user):** needs more setup, but runs the real client, including its failure handling. Uses `node:http`, with no new dependency.

Neither approach detects changes to the real PokéAPI.

## Proposed design

### Data

- `users` gains two required columns: `password text` and `pokemons integer[]` (PokéAPI Pokémon IDs).
- Delete the migration and its configuration, set `synchronize: true`, and update the README. Mark `synchronize` with a `shortcut:` comment: it can drop columns and their data, so return to migrations before storing data worth keeping.
- Before the first start with the new schema, drop only the `users` table, once, in the development and `testing_lab_test` databases. This permanently deletes all their users. Check each target database first. TypeORM recreates the table; leave the old migration history table alone.

### API

- POST and PUT require `password` (a non-empty string without null characters) and `pokemons` (a non-empty array of unique IDs). PUT replaces both.
- IDs must be JSON integers from 1 to 2147483647 (the Postgres `integer` maximum); numeric strings are rejected. Writes do not call PokéAPI, so an unknown ID is accepted and fails on reads.
- POST and PUT return `pokemons` as IDs, such as `[25, 1]`. Both GET endpoints return only names, such as `["pikachu", "bulbasaur"]`, in the saved order.
- All four endpoints that return users include the plaintext password. Use made-up passwords only.
- Use separate Swagger response DTOs for writes and reads.

### PokéAPI client

- One concrete `PokemonClient` class in `src/user/pokemon.client.ts` holds all PokéAPI logic and uses the built-in `fetch`. It is a provider in `UserModule`.
- `TypeOrmUserRepository` uses the client in `findAll` and `findById`, which return users with Pokémon names. `save` and `update` still take and return IDs without calling it. `UserService` does not know about the client.
- Tradeoff: repository reads now depend on both Postgres and PokéAPI, so either can make them fail.
- `POKEAPI_URL` sets the base URL and is required; the app fails at startup without it. Add it to `.env.example`. The client requests `/pokemon/{id}` and uses only the `name` field of the response.
- Each request has a 3-second timeout that also covers reading the body.
- Fetch each distinct ID once per incoming request, in parallel. There is no cache between requests. Mark the unbounded parallel requests and unpaginated user list with a `shortcut:` comment.
- A non-2xx response (including 404), network error, timeout, invalid JSON, or response without a non-empty string `name` becomes a `502`. One unknown ID therefore makes `GET /users` fail for everyone.
- A missing user still returns `404`, without calling PokéAPI. An empty user list also makes no PokéAPI calls.

### Seed

- `bun run seed` deletes all users and inserts 5 made-up users, each with a password and Pokémon IDs, in one transaction.
- It only runs when called, never at app startup. It uses the configured database, does not call PokéAPI, and can be rerun safely, although it always deletes existing users.

## Testing

Integration tests use real HTTP requests to the app, the real Postgres test database, and the real PokéAPI client. The fake server listens on `127.0.0.1` with a free port; set `POKEAPI_URL` before the app module creates the client. Reset its responses and request log between tests, and close it afterwards. Tests never fall back to the real PokéAPI.

Cover:

- create, list, find and replace, including saved values, response formats and plaintext passwords
- invalid passwords and Pokémon lists
- one request per distinct Pokémon when users share one, with the saved order kept
- no PokéAPI calls for a missing user or an empty list
- `502` for an upstream 404, upstream 500, dropped connection, timeout, invalid JSON, and a missing or invalid name
- the seed removing existing users, creating exactly 5, and giving the same result when rerun; it must refuse to run in tests unless connected to `testing_lab_test`

Update the existing unit and e2e tests for the new fields. Run the unit tests, e2e tests, lint, build, and `tsc --noEmit -p tsconfig.json`. The type check had an error in `test/user.e2e-spec.ts` on 2026-11-28, so check whether it is still there before making changes.

## Non-goals

Login, password hashing, hiding passwords, caching, retries, pagination, a separate Pokémon table, and tests against the real PokéAPI.

## Left to the builder

File names, sample users, and the structure of the test helper.
