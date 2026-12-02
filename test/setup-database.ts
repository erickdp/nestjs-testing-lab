import { DataSource } from 'typeorm';

export const testDatabase = 'testing_lab_test';

export default async function setup() {
  const admin = new DataSource({
    type: 'postgres',
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    username: process.env.POSTGRES_USER,
    password: process.env.POSTGRES_PASSWORD,
    // The test database may not exist yet, so connect to the default one.
    database: 'postgres',
  });
  await admin.initialize();
  try {
    const found = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [testDatabase],
    );
    if (found.length === 0) {
      await admin.query(`CREATE DATABASE ${testDatabase}`);
    }
  } finally {
    await admin.destroy();
  }
}
