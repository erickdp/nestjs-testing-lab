import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { startFakePokeApi } from './fake-pokeapi.js';

describe('AppController (e2e)', () => {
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
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  afterEach(async () => {
    await app.close();
  });
});
