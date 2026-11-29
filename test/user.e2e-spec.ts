import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('UserController (e2e)', () => {
  const input = { name: 'Ada', email: 'ada@example.com' };
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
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
});
