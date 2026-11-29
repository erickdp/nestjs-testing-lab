# User Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create, list, and find users through layers whose storage dependency is inverted.

**Architecture:** The controller calls the service, which depends on the abstract `UserRepository`. `InMemoryUserRepository` extends that contract, and `UserModule` binds the two.

**Tech Stack:** NestJS 12, TypeScript, Zod 4, Vitest, Supertest, Bun

**Spec:** `docs/superpowers/specs/2026-11-28-user-module-design.md`

## Global Constraints

- Relative imports end in `.js`.
- Import types used in decorated signatures with `import type`. Import injected classes, including `UserRepository`, as values.
- `user.service.ts` must not import `in-memory-user.repository.ts`.
- Zod is the only new dependency.
- There are no commit steps because the folder is not a Git repository. Do not initialize one.

## Review Focus

- Whitespace-only name: returns 400 (Task 2).
- Missing request body: returns 400, not 500 (Task 2).
- Client-supplied `id`: ignored in favor of the generated UUID (Task 2).
- Empty repository: `GET /users` returns 200 and `[]` (Task 2).
- Unknown ID, including a non-UUID: returns 404 (Task 2).

---

### Task 1: Service and repository contract

**Files:**
- Create: `src/user/user.ts`, `src/user/user.repository.ts`, `src/user/user.service.ts`
- Test: `src/user/user.service.spec.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:

```ts
// user.ts
export interface User { id: string; name: string; email: string }

// user.repository.ts
export abstract class UserRepository {
  abstract save(user: User): Promise<User>;
  abstract findAll(): Promise<User[]>;
  abstract findById(id: string): Promise<User | undefined>;
}

// user.service.ts: UserService, constructor(private readonly users: UserRepository)
create(input: Omit<User, 'id'>): Promise<User>
findAll(): Promise<User[]>
findById(id: string): Promise<User>
```

- [ ] **Step 1: Write the failing service tests**

Before each test, create `repository = { save: vi.fn(), findAll: vi.fn(), findById: vi.fn() }`. Use a Nest testing module with `UserService` and `{ provide: UserRepository, useValue: repository }`. Use this fixture: `const user = { id: 'user-1', name: 'Ada', email: 'ada@example.com' }`.

```ts
it('creates a user with a generated UUID', async () => {
  repository.save.mockImplementation(async (value) => value);
  const result = await service.create({ name: user.name, email: user.email });
  expect(result).toEqual({
    id: expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/),
    name: user.name,
    email: user.email,
  });
  expect(repository.save).toHaveBeenCalledWith(result);
});

it('lists users', async () => {
  repository.findAll.mockResolvedValue([user]);
  await expect(service.findAll()).resolves.toEqual([user]);
});

it('finds a user by id', async () => {
  repository.findById.mockResolvedValue(user);
  await expect(service.findById(user.id)).resolves.toEqual(user);
  expect(repository.findById).toHaveBeenCalledWith(user.id);
});

it('throws NotFoundException for an unknown id', async () => {
  repository.findById.mockResolvedValue(undefined);
  await expect(service.findById('missing')).rejects.toBeInstanceOf(NotFoundException);
});
```

- [ ] **Step 2: Confirm the tests fail**

Run: `bun run test src/user/user.service.spec.ts`
Expected: FAIL because the user modules do not exist.

- [ ] **Step 3: Implement the interfaces above**

Mark `UserService` with `@Injectable()`. Generate IDs with `randomUUID` from `node:crypto`.

- [ ] **Step 4: Confirm the tests pass**

Run: `bun run test src/user/user.service.spec.ts`
Expected: 4 tests pass.

### Task 2: Storage, HTTP endpoints, and wiring

**Files:**
- Create: `src/user/in-memory-user.repository.ts`, `src/user/user.controller.ts`, `src/user/user.module.ts`
- Modify: `src/app.module.ts`, `package.json`, `bun.lock`
- Test: `test/user.e2e-spec.ts`

**Interfaces:**
- Consumes: `User`, `UserRepository`, and `UserService` from Task 1.
- Produces: `InMemoryUserRepository`, `UserController`, and `UserModule`.

- [ ] **Step 1: Install Zod**

Run: `bun add zod@^4`
Expected: `package.json` and `bun.lock` include Zod 4.

- [ ] **Step 2: Write the failing HTTP tests**

Follow the setup and teardown in `test/app.e2e-spec.ts`, importing `AppModule`. Create a new app for each test. Do not register a global pipe; this proves that the route validates its own input.

```ts
const input = { name: 'Ada', email: 'ada@example.com' };

it('creates, lists, and finds a user', async () => {
  const server = app.getHttpServer();
  const { body } = await request(server)
    .post('/users').send({ ...input, id: 'client-id' }).expect(201);
  expect(body).toEqual({ ...input, id: expect.any(String) });
  expect(body.id).not.toBe('client-id');
  await request(server).get('/users').expect(200).expect([body]);
  await request(server).get(`/users/${body.id}`).expect(200).expect(body);
});

it('returns an empty list', () =>
  request(app.getHttpServer()).get('/users').expect(200).expect([]));

it('returns 404 for an unknown id', () =>
  request(app.getHttpServer()).get('/users/missing').expect(404));

it.each([
  { ...input, name: '' },
  { ...input, name: '   ' },
  { ...input, email: 'invalid' },
  {},
])('rejects invalid input: %j', (body) =>
  request(app.getHttpServer()).post('/users').send(body).expect(400));

it('rejects a missing body', () =>
  request(app.getHttpServer()).post('/users').expect(400));
```

- [ ] **Step 3: Confirm the tests fail**

Run: `bun run test:e2e test/user.e2e-spec.ts`
Expected: FAIL because the `/users` routes do not exist. The unknown-ID test may already pass because missing routes also return 404.

- [ ] **Step 4: Implement `InMemoryUserRepository`**

Mark it with `@Injectable()`, extend `UserRepository`, and store users in a private `Map<string, User>` keyed by ID.

- [ ] **Step 5: Implement `UserController` at `/users`**

Inject `UserService` only. Keep this schema in the controller file:

```ts
const createUserSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});
type CreateUserInput = z.infer<typeof createUserSchema>;
```

- `POST /`: `create(input: CreateUserInput): Promise<User>`. Decorate `input` with `@Body({ schema: createUserSchema, pipes: [new StandardSchemaValidationPipe()] })`.
- `GET /`: `findAll(): Promise<User[]>`.
- `GET /:id`: `findById(id: string): Promise<User>`, with `@Param('id')`.

- [ ] **Step 6: Wire the modules**

In `UserModule`, register `UserController`, `UserService`, and `{ provide: UserRepository, useClass: InMemoryUserRepository }`. Add `UserModule` to the `AppModule` imports.

- [ ] **Step 7: Confirm the tests pass**

Run: `bun run test:e2e test/user.e2e-spec.ts`
Expected: 8 tests pass.

- [ ] **Step 8: Format the changed files and run all checks**

Run: `bunx prettier --write src/user src/app.module.ts test/user.e2e-spec.ts`
Run: `bun run test && bun run test:e2e && bun run lint && bun run build`
Expected: every command exits 0, and the existing `Hello World!` tests still pass.
