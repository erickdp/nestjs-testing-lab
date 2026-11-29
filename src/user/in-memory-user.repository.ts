import { Injectable } from '@nestjs/common';
import type { User } from './user.js';
import { UserRepository } from './user.repository.js';

// shortcut: data is lost on restart, replace when persistence is needed
@Injectable()
export class InMemoryUserRepository extends UserRepository {
  private readonly users = new Map<string, User>();

  async save(user: User): Promise<User> {
    this.users.set(user.id, user);
    return user;
  }

  async findAll(): Promise<User[]> {
    return [...this.users.values()];
  }

  async findById(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async update(user: User): Promise<User | undefined> {
    return this.users.has(user.id) ? this.save(user) : undefined;
  }

  async delete(id: string): Promise<boolean> {
    return this.users.delete(id);
  }
}
