import { DataSource } from 'typeorm';
import { databaseOptions } from './../src/database/database.options.js';
import { sampleUsers, seedUsers } from './../src/database/seed-users.js';
import { UserEntity } from './../src/user/user.entity.js';
import { databaseName, testDatabase } from './setup-database.js';

describe('seedUsers (e2e)', () => {
  const existing = {
    id: 'abcdefab-cdef-4abc-8def-abcdefabcdef',
    name: 'Existing',
    email: 'existing@example.com',
    password: 'existing123',
    pokemons: [7],
  };
  let dataSource: DataSource;

  beforeEach(async () => {
    // Check the name before connecting, because synchronize changes tables.
    if (databaseName(databaseOptions.url) !== testDatabase) {
      throw new Error('Refusing to clear a database that is not for tests');
    }
    dataSource = await new DataSource(databaseOptions).initialize();
    const [{ name }] = await dataSource.query(
      'SELECT current_database() AS name',
    );
    if (name !== testDatabase) {
      throw new Error('Refusing to clear a database that is not for tests');
    }
    await dataSource.query('TRUNCATE users');
    await dataSource.getRepository(UserEntity).insert({ ...existing });
  });

  afterEach(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('replaces all users with the same five users on every run', async () => {
    expect(sampleUsers).toHaveLength(5);
    for (const user of sampleUsers) {
      expect(user.password).not.toBe('');
      expect(user.pokemons).not.toHaveLength(0);
    }
    for (let run = 0; run < 2; run++) {
      await seedUsers(dataSource);
      const users = await dataSource
        .getRepository(UserEntity)
        .find({ order: { id: 'ASC' } });
      expect(users).toEqual(
        sampleUsers.toSorted((a, b) => a.id.localeCompare(b.id)),
      );
    }
  });

  it('keeps existing users when seeding fails', async () => {
    await expect(
      seedUsers(dataSource, [sampleUsers[0], sampleUsers[0]]),
    ).rejects.toThrow('duplicate key');
    expect(await dataSource.getRepository(UserEntity).find()).toEqual([
      existing,
    ]);
  });
});
