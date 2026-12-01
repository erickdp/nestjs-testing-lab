import { randomUUID } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { User, UserWithPokemonNames } from './user.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class UserService {
  constructor(private readonly users: UserRepository) {}

  create(input: Omit<User, 'id'>): Promise<User> {
    return this.users.save({ ...input, id: randomUUID() });
  }

  findAll(): Promise<UserWithPokemonNames[]> {
    return this.users.findAll();
  }

  async findById(id: string): Promise<UserWithPokemonNames> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async update(id: string, input: Omit<User, 'id'>): Promise<User> {
    const user = await this.users.update({ ...input, id });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.users.delete(id))) {
      throw new NotFoundException(`User ${id} not found`);
    }
  }
}
