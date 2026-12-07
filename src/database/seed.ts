import { DataSource } from 'typeorm';
import { databaseOptions } from './database.options.js';
import { seedUsers } from './seed-users.js';

const dataSource = await new DataSource(databaseOptions).initialize();
try {
  await seedUsers(dataSource);
  console.log(`Seeded ${dataSource.driver.database}`);
} finally {
  await dataSource.destroy();
}
