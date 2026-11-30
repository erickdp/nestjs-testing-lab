import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { UserRepository } from './../src/user/user.repository.js';
import { testDatabase } from './setup-database.js';

describe('UserController (e2e)', () => {
  const input = { name: 'Ada', email: 'ada@example.com' };
  let app: INestApplication<App>;

  beforeEach(async () => {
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
    request(app.getHttpServer()).post('/users').send(body).expect(400),
  );

  it('rejects a missing body', () =>
    request(app.getHttpServer()).post('/users').expect(400));

  it('replaces a user without changing its id', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const replacement = { name: 'Grace', email: 'grace@example.com' };
    const expected = { ...replacement, id: user.id };
    const { body } = await request(server)
      .put(`/users/${user.id}`)
      .send({ ...replacement, id: 'client-id' })
      .expect(200);
    expect(body).toEqual(expected);
    const { body: users } = await request(server).get('/users').expect(200);
    expect(users).toEqual([expected]);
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
    expect(body).toEqual(user);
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
    expect(users).toEqual([other]);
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
    expect(users).toEqual([user]);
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
    expect(body).toEqual(user);
  });

  it('keeps creation order after an update', async () => {
    const server = app.getHttpServer();
    const { body: first } = await request(server).post('/users').send(input);
    const { body: second } = await request(server).post('/users').send(input);
    await request(server).put(`/users/${first.id}`).send(input).expect(200);
    const { body } = await request(server).get('/users').expect(200);
    expect(body).toEqual([first, second]);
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
    expect(body).toEqual(user);
  });

  it('reports only relevant errors when the name is missing', async () => {
    const server = app.getHttpServer();
    const { body: user } = await request(server).post('/users').send(input);
    const expected = ['name should not be empty', 'name must be a string'];
    const body = { email: input.email };
    const post = await request(server).post('/users').send(body).expect(400);
    expect(post.body.message).toEqual(expected);
    const put = await request(server)
      .put(`/users/${user.id}`)
      .send(body)
      .expect(400);
    expect(put.body.message).toEqual(expected);
  });
});
