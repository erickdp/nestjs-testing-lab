import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { testDatabase } from './setup-database.js';

describe('User API with mocked HTTP (e2e)', () => {
  const baseUrl = 'https://pokeapi.test/api/v2';
  const input = {
    name: 'Ada',
    email: 'ada@example.com',
    password: 'pikachu123',
    pokemons: [25, 1],
  };
  const pokemons: Record<string, string> = {
    [`${baseUrl}/pokemon/1`]: 'bulbasaur',
    [`${baseUrl}/pokemon/25`]: 'pikachu',
  };
  const fetchMock = vi.fn<(url: string) => Promise<Response>>();
  let app: INestApplication<App>;

  beforeEach(async () => {
    vi.stubEnv('POKEAPI_URL', baseUrl);
    // Supertest does not use fetch, so this only replaces calls to PokéAPI.
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset().mockImplementation(async (url) => {
      const name = pokemons[url];
      if (!name) throw new Error(`Unexpected request: ${url}`);
      return Response.json({ name });
    });

    const moduleFixture = await Test.createTestingModule({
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
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await app?.close();
  });

  async function createUser() {
    const { body } = await request(app.getHttpServer())
      .post('/users')
      .send(input)
      .expect(201);
    return body;
  }

  it('POST /users saves the Pokémon IDs without calling PokéAPI', async () => {
    expect(await createUser()).toEqual({ ...input, id: expect.any(String) });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['list', 'single user'])(
    'GET %s returns names from PokéAPI',
    async (route) => {
      const user = await createUser();
      const expected = { ...user, pokemons: ['pikachu', 'bulbasaur'] };
      const isList = route === 'list';
      const { body } = await request(app.getHttpServer())
        .get(isList ? '/users' : `/users/${user.id}`)
        .expect(200);
      expect(body).toEqual(isList ? [expected] : expected);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      for (const url of Object.keys(pokemons)) {
        expect(fetchMock).toHaveBeenCalledWith(url, expect.anything());
      }
    },
  );

  it('PUT /users/:id replaces the user without calling PokéAPI', async () => {
    const user = await createUser();
    const replacement = { ...input, name: 'Grace', pokemons: [1] };
    const { body } = await request(app.getHttpServer())
      .put(`/users/${user.id}`)
      .send(replacement)
      .expect(200);
    expect(body).toEqual({ ...replacement, id: user.id });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('DELETE /users/:id removes the user without calling PokéAPI', async () => {
    const user = await createUser();
    const server = app.getHttpServer();
    await request(server).delete(`/users/${user.id}`).expect(204);
    await request(server).get(`/users/${user.id}`).expect(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const failures: [string, () => Promise<Response>][] = [
    ['404', async () => Response.json({ name: 'pikachu' }, { status: 404 })],
    ['500', async () => Response.json({ name: 'pikachu' }, { status: 500 })],
    ['network error', () => Promise.reject(new TypeError('fetch failed'))],
    ['invalid JSON', async () => new Response('{')],
    ['missing name', async () => Response.json({})],
  ];

  it.each(failures)(
    'GET returns 502 when PokéAPI fails: %s',
    async (_name, respond) => {
      const user = await createUser();
      fetchMock.mockImplementation(respond);
      for (const path of ['/users', `/users/${user.id}`]) {
        const { body } = await request(app.getHttpServer())
          .get(path)
          .expect(502);
        expect(body.message).toBe('PokéAPI request failed');
      }
      expect(fetchMock).toHaveBeenCalled();
    },
  );
});
