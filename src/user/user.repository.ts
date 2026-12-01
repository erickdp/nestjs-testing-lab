import type { User, UserWithPokemonNames } from './user.js';

export abstract class UserRepository {
  abstract save(user: User): Promise<User>;
  abstract findAll(): Promise<UserWithPokemonNames[]>;
  abstract findById(id: string): Promise<UserWithPokemonNames | undefined>;
  abstract update(user: User): Promise<User | undefined>;
  abstract delete(id: string): Promise<boolean>;
}
