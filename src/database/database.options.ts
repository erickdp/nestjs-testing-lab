import type { DataSourceOptions } from 'typeorm';
import { UserEntity } from '../user/user.entity.js';

export const databaseOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [UserEntity],
  // shortcut: synchronize can drop columns and their data, return to migrations before storing data worth keeping
  synchronize: true,
} satisfies DataSourceOptions;
