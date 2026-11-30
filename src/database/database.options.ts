import type { DataSourceOptions } from 'typeorm';
import { UserEntity } from '../user/user.entity.js';
import { CreateUsers1795824000000 } from './migrations/1795824000000-create-users.js';

export const databaseOptions = {
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  entities: [UserEntity],
  migrations: [CreateUsers1795824000000],
  // shortcut: one instance migrates at startup, use a deploy step when running several
  migrationsRun: true,
  synchronize: false,
} satisfies DataSourceOptions;
