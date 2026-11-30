import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { UserEntity } from './user.entity.js';
import type { User } from './user.js';
import { UserRepository } from './user.repository.js';

// Postgres rejects invalid UUIDs and ignores their letter case; our ids are lowercase.
function isUserId(id: string): boolean {
  return isUUID(id) && id === id.toLowerCase();
}

@Injectable()
export class TypeOrmUserRepository extends UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {
    super();
  }

  async save(user: User): Promise<User> {
    // TypeORM adds generated columns to the object it inserts, so pass a copy.
    await this.users.insert({ ...user });
    return user;
  }

  findAll(): Promise<User[]> {
    return this.users.find({ order: { createdAt: 'ASC', id: 'ASC' } });
  }

  async findById(id: string): Promise<User | undefined> {
    if (!isUserId(id)) return undefined;
    return (await this.users.findOneBy({ id })) ?? undefined;
  }

  async update(user: User): Promise<User | undefined> {
    if (!isUserId(user.id)) return undefined;
    const { id, name, email } = user;
    const { affected } = await this.users.update({ id }, { name, email });
    return affected ? user : undefined;
  }

  async delete(id: string): Promise<boolean> {
    if (!isUserId(id)) return false;
    const { affected } = await this.users.delete({ id });
    return Boolean(affected);
  }
}
