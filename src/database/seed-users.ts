import type { DataSource } from 'typeorm';
import { UserEntity } from '../user/user.entity.js';
import type { User } from '../user/user.js';

export const sampleUsers: User[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    password: 'pikachu123',
    pokemons: [25, 1],
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Grace Hopper',
    email: 'grace@example.com',
    password: 'charmander123',
    pokemons: [4, 7, 25],
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Alan Turing',
    email: 'alan@example.com',
    password: 'mewtwo123',
    pokemons: [150, 151],
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Katherine Johnson',
    email: 'katherine@example.com',
    password: 'snorlax123',
    pokemons: [143, 133],
  },
  {
    id: '55555555-5555-4555-8555-555555555555',
    name: 'Margaret Hamilton',
    email: 'margaret@example.com',
    password: 'gengar123',
    pokemons: [94, 1, 6],
  },
];

export async function seedUsers(
  dataSource: DataSource,
  users: User[] = sampleUsers,
): Promise<void> {
  await dataSource.transaction(async (manager) => {
    await manager.createQueryBuilder().delete().from(UserEntity).execute();
    // TypeORM adds generated columns to the objects it inserts, so pass copies.
    await manager.insert(
      UserEntity,
      users.map((user) => ({ ...user })),
    );
  });
}
