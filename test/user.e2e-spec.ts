import type { RequestListener } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { UserRepository } from './../src/user/user.repository.js';
import { startFakePokeApi } from './fake-pokeapi.js';
import { testDatabase } from './setup-database.js';

describe('UserController (e2e)', () => {
  const input = {
    name: 'Ada',
    email: 'ada@example.com',
    password: 'pikachu123',
    pokemons: [25, 1],
  };
  const names = ['pikachu', 'bulbasaur'];
  let app: INestApplication<App>;
  let pokeApi: Awaited<ReturnType<typeof startFakePokeApi>>;
  const originalUrl = process.env.POKEAPI_URL;

  beforeAll(async () => {
    pokeApi = await startFakePokeApi();
    process.env.POKEAPI_URL = pokeApi.url;
  });

  afterAll(async () => {
    if (originalUrl === undefined) delete process.env.POKEAPI_URL;
    else process.env.POKEAPI_URL = originalUrl;
    await pokeApi.close();
  });

  beforeEach(async () => {
    pokeApi.reset();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const dataSource = app.get(DataSource);
    if (dataSource.options.database !== testDatabase) {
      throw new Error('Refusing to clear a database that is not for tests');
    }
    await dataSource.query('TRUNCATE users');
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates, lists, and finds a user', async () => {
    const server = app.getHttpServer();
    const { body } = await request(server)
      .post('/users')
      .send({ ...input, id: 'client-id' })
      .expect(201);
    expect(body).toEqual({ ...input, id: expect.any(String) });
    expect(body.id).not.toBe('client-id');
    await request(server)
      .get('/users')
      .expect(200)
      .expect([{ ...body, pokemons: names }]);
    await request(server)
      .get(`/users/${body.id}`)
      .expect(200)
      .expect({ ...body, pokemons: names });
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
    request(app.getHttpServer()).post('/users').send(body).expect(400),
  );

  it('rejects a missing body', () =>
    request(app.getHttpServer()).post('/users').expect(400));

  it('replaces a user without changing its id', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const replacement = {
      ...input,
      name: 'Grace',
      email: 'grace@example.com',
    };
    const expected = { ...replacement, id: user.id };
    const { body } = await request(server)
      .put(`/users/${user.id}`)
      .send({ ...replacement, id: 'client-id' })
      .expect(200);
    expect(body).toEqual(expected);
    const { body: users } = await request(server).get('/users').expect(200);
    expect(users).toEqual([{ ...expected, pokemons: names }]);
  });

  it('rejects an invalid or partial replacement and keeps the user', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const path = `/users/${user.id}`;
    await request(server).put(path).send({ name: 'Grace' }).expect(400);
    await request(server)
      .put(path)
      .send({ ...input, email: 'invalid' })
      .expect(400);
    await request(server).put(path).expect(400);
    const { body } = await request(server).get(path).expect(200);
    expect(body).toEqual({ ...user, pokemons: names });
  });

  it('returns 404 when replacing an unknown user without creating it', async () => {
    const server = app.getHttpServer();
    const { body } = await request(server)
      .put('/users/missing')
      .send(input)
      .expect(404);
    expect(body.message).toBe('User missing not found');
    await request(server).get('/users').expect(200).expect([]);
  });

  it('deletes only the requested user and returns 404 on repeat', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const { body: other } = await request(server).post('/users').send(input);
    const path = `/users/${user.id}`;
    const response = await request(server).delete(path).expect(204);
    expect(response.text).toBe('');
    const { body: users } = await request(server).get('/users').expect(200);
    expect(users).toEqual([{ ...other, pokemons: names }]);
    const { body } = await request(server).delete(path).expect(404);
    expect(body.message).toBe(`User ${user.id} not found`);
  });

  it('trims the name and drops unknown fields on POST and PUT', async () => {
    const server = app.getHttpServer();
    const body = { ...input, name: ' Ada ', admin: true };
    const { body: user } = await request(server)
      .post('/users')
      .send(body)
      .expect(201);
    expect(user).toEqual({ ...input, id: expect.any(String) });
    const { body: updated } = await request(server)
      .put(`/users/${user.id}`)
      .send(body)
      .expect(200);
    expect(updated).toEqual(user);
  });

  it.each([
    [{ ...input, name: 123 }],
    [{ ...input, name: null }],
    [{ ...input, name: ['Ada'] }],
    [{ ...input, email: 123 }],
    [[]],
    [[input]],
  ])('rejects wrongly typed input on POST and PUT: %j', async (body) => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    await request(server).post('/users').send(body).expect(400);
    await request(server).put(`/users/${user.id}`).send(body).expect(400);
    const { body: users } = await request(server).get('/users').expect(200);
    expect(users).toEqual([{ ...user, pokemons: names }]);
  });

  it('keeps users after the app restarts', async () => {
    const { body: user } = await request(app.getHttpServer())
      .post('/users')
      .send(input)
      .expect(201);
    await app.close();

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();

    const { body } = await request(app.getHttpServer())
      .get(`/users/${user.id}`)
      .expect(200);
    expect(body).toEqual({ ...user, pokemons: names });
  });

  it('keeps creation order after an update', async () => {
    const server = app.getHttpServer();
    const { body: first } = await request(server).post('/users').send(input);
    const { body: second } = await request(server).post('/users').send(input);
    await request(server).put(`/users/${first.id}`).send(input).expect(200);
    const { body } = await request(server).get('/users').expect(200);
    expect(body).toEqual([
      { ...first, pokemons: names },
      { ...second, pokemons: names },
    ]);
  });

  it.each(['missing', '00000000-0000-4000-8000-000000000000'])(
    'returns 404 for unknown id %s on every route',
    async (id) => {
      const server = app.getHttpServer();
      await request(server).get(`/users/${id}`).expect(404);
      await request(server).put(`/users/${id}`).send(input).expect(404);
      await request(server).delete(`/users/${id}`).expect(404);
    },
  );

  it('rejects null characters, which Postgres cannot store', async () => {
    const server = app.getHttpServer();
    const body = { ...input, name: 'A\0da' };
    await request(server).post('/users').send(body).expect(400);
    const { body: user } = await request(server).post('/users').send(input);
    await request(server).put(`/users/${user.id}`).send(body).expect(400);
  });

  it('treats ids as case-sensitive on every route', async () => {
    const server = app.getHttpServer();
    // A fixed id, because a random UUID could have no letters to change.
    const user = { ...input, id: 'abcdefab-cdef-4abc-8def-abcdefabcdef' };
    await app.get(UserRepository).save(user);
    const path = `/users/${user.id.toUpperCase()}`;
    await request(server).get(path).expect(404);
    await request(server).put(path).send(input).expect(404);
    await request(server).delete(path).expect(404);
    const { body } = await request(server).get(`/users/${user.id}`).expect(200);
    expect(body).toEqual({ ...user, pokemons: names });
  });

  it('reports only relevant errors when the name is missing', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const expected = ['name should not be empty', 'name must be a string'];
    const { name: _name, ...body } = input;
    const post = await request(server).post('/users').send(body).expect(400);
    expect(post.body.message).toEqual(expected);
    const put = await request(server)
      .put(`/users/${user.id}`)
      .send(body)
      .expect(400);
    expect(put.body.message).toEqual(expected);
  });

  it.each([
    ...['', 123, null, 'a\0b', undefined].map((password) => ({ password })),
    ...[
      [],
      25,
      null,
      [25, 25],
      ['25'],
      [1.5],
      [null],
      [0],
      [-1],
      [2147483648],
      undefined,
    ].map((pokemons) => ({ pokemons })),
  ])(
    'rejects invalid passwords and Pokémon IDs on POST and PUT: %j',
    async (invalid) => {
      const server = app.getHttpServer();
      const { body: user } = await request(server).post('/users').send(input);
      const body = { ...input, ...invalid };
      await request(server).post('/users').send(body).expect(400);
      await request(server).put(`/users/${user.id}`).send(body).expect(400);
      expect(
        await app
          .get(DataSource)
          .query('SELECT id, name, email, password, pokemons FROM users'),
      ).toEqual([{ ...input, id: user.id }]);
    },
  );

  it('saves replaced passwords and Pokémon IDs', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const replacement = { ...input, password: 'changed', pokemons: [4, 25] };
    const { body } = await request(server)
      .put(`/users/${user.id}`)
      .send(replacement)
      .expect(200);
    expect(body).toEqual({ ...replacement, id: user.id });
    expect(
      await app
        .get(DataSource)
        .query('SELECT password, pokemons FROM users WHERE id = $1', [user.id]),
    ).toEqual([{ password: 'changed', pokemons: [4, 25] }]);
  });

  it('fetches each distinct Pokémon once and keeps saved order', async () => {
    const server = app.getHttpServer();
    await request(server).post('/users').send(input).expect(201);
    await request(server)
      .post('/users')
      .send({ ...input, pokemons: [1, 25] })
      .expect(201);
    pokeApi.reset();
    const { body } = await request(server).get('/users').expect(200);
    expect(body.map((user: { pokemons: string[] }) => user.pokemons)).toEqual([
      ['pikachu', 'bulbasaur'],
      ['bulbasaur', 'pikachu'],
    ]);
    expect(pokeApi.requests.toSorted()).toEqual(['/pokemon/1', '/pokemon/25']);
  });

  it('does not call PokéAPI for an empty list', async () => {
    await request(app.getHttpServer()).get('/users').expect(200);
    expect(pokeApi.requests).toEqual([]);
  });

  it('does not call PokéAPI for a missing user', async () => {
    await request(app.getHttpServer())
      .get('/users/00000000-0000-4000-8000-000000000000')
      .expect(404);
    expect(pokeApi.requests).toEqual([]);
  });

  it('does not call PokéAPI for writes', async () => {
    const server = app.getHttpServer();
    const { body } = await request(server)
      .post('/users')
      .send(input)
      .expect(201);
    await request(server).put(`/users/${body.id}`).send(input).expect(200);
    await request(server).delete(`/users/${body.id}`).expect(204);
    expect(pokeApi.requests).toEqual([]);
  });

  it('accepts a base URL with a trailing slash', async () => {
    await app.close();
    process.env.POKEAPI_URL = `${pokeApi.url}/`;
    try {
      const moduleFixture = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = moduleFixture.createNestApplication();
      await app.init();
    } finally {
      process.env.POKEAPI_URL = pokeApi.url;
    }
    const server = app.getHttpServer();
    const { body } = await request(server)
      .post('/users')
      .send({ ...input, pokemons: [25] });
    await request(server).get(`/users/${body.id}`).expect(200);
    expect(pokeApi.requests).toEqual(['/pokemon/25']);
  });

  const failures: [string, RequestListener][] = [
    ['404', (_req, res) => res.writeHead(404).end('{"name":"pikachu"}')],
    ['500', (_req, res) => res.writeHead(500).end('{"name":"pikachu"}')],
    ['dropped connection', (req) => req.socket.destroy()],
    ['invalid JSON', (_req, res) => res.end('{')],
    ['null', (_req, res) => res.end('null')],
    ['missing name', (_req, res) => res.end('{}')],
    ['non-string name', (_req, res) => res.end('{"name":25}')],
    ['empty name', (_req, res) => res.end('{"name":""}')],
  ];

  it.each(failures)(
    'returns 502 when PokéAPI fails: %s',
    async (_name, handler) => {
      const server = app.getHttpServer();
      const { body: user } = await request(server).post('/users').send(input);
      pokeApi.respond('/pokemon/25', handler);
      for (const path of ['/users', `/users/${user.id}`]) {
        const { body } = await request(server).get(path).expect(502);
        expect(body.message).toBe('PokéAPI request failed');
      }
    },
  );

  const stalls: [string, RequestListener][] = [
    ['no headers', () => {}],
    // especifica q la respuesta está ok pero no generó todo el contenido, se queda a medias y por timeout cierra conexión
    ['stalled body', (_req, res) => void res.writeHead(200).write('{"name":')],
  ];

  it.each(stalls)(
    'returns 502 when PokéAPI times out: %s',
    async (_name, handler) => {
      const server = app.getHttpServer();
      const { body: user } = await request(server).post('/users').send(input);
      pokeApi.respond('/pokemon/25', handler);
      for (const path of ['/users', `/users/${user.id}`]) {
        const start = performance.now();
        await request(server).get(path).expect(502);
        const elapsed = performance.now() - start;
        expect(elapsed).toBeGreaterThan(2500);
        expect(elapsed).toBeLessThan(5000);
      }
    },
    10_000,
  );
});
