import { DataSource } from 'typeorm';

export const testDatabase = 'testing_lab_test';

// postgresql://user:password@host:5432/name -> name
export const databaseName = (url = '') =>
  URL.parse(url)?.pathname.slice(1);

export default async function setup() {
  const admin = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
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
