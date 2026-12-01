import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { PokemonClient } from './pokemon.client.js';
import { UserEntity } from './user.entity.js';
import type { User, UserWithPokemonNames } from './user.js';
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
    private readonly pokemonClient: PokemonClient,
  ) {
    super();
  }

  async save(user: User): Promise<User> {
    // TypeORM adds generated columns to the object it inserts, so pass a copy.
    await this.users.insert({ ...user });
    return user;
  }

  async findAll(): Promise<UserWithPokemonNames[]> {
    return this.withPokemonNames(
      await this.users.find({ order: { createdAt: 'ASC', id: 'ASC' } }),
    );
  }

  async findById(id: string): Promise<UserWithPokemonNames | undefined> {
    if (!isUserId(id)) return undefined;
    const user = await this.users.findOneBy({ id });
    return user ? (await this.withPokemonNames([user]))[0] : undefined;
  }

  async update(user: User): Promise<User | undefined> {
    if (!isUserId(user.id)) return undefined;
    const { id, ...fields } = user;
    const { affected } = await this.users.update({ id }, fields);
    return affected ? user : undefined;
  }

  async delete(id: string): Promise<boolean> {
    if (!isUserId(id)) return false;
    const { affected } = await this.users.delete({ id });
    return Boolean(affected);
  }

  private async withPokemonNames(
    users: User[],
  ): Promise<UserWithPokemonNames[]> {
    const ids = [...new Set(users.flatMap((user) => user.pokemons))];
    // shortcut: unpaginated users and unbounded parallel requests, add pagination and a concurrency limit as data grows
    const names = new Map(
      await Promise.all(
        ids.map(
          async (id) => [id, await this.pokemonClient.findName(id)] as const,
        ),
      ),
    );
    return users.map((user) => ({
      ...user,
      pokemons: user.pokemons.map((id) => names.get(id)!),
    }));
  }
}
