import type { User } from './user.js';

export abstract class UserRepository {
  abstract save(user: User): Promise<User>;
  abstract findAll(): Promise<User[]>;
  abstract findById(id: string): Promise<User | undefined>;
  abstract update(user: User): Promise<User | undefined>;
  abstract delete(id: string): Promise<boolean>;
}
