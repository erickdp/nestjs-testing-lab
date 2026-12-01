import type { DataSourceOptions } from 'typeorm';
import { UserEntity } from '../user/user.entity.js';

export const databaseOptions = {
  type: 'postgres',
  host: process.env.POSTGRES_HOST,
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
  entities: [UserEntity],
  // shortcut: synchronize can drop columns and their data, return to migrations before storing data worth keeping
  synchronize: true,
} satisfies DataSourceOptions;
