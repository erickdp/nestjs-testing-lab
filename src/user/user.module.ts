import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PokemonClient } from './pokemon.client.js';
import { TypeOrmUserRepository } from './typeorm-user.repository.js';
import { UserController } from './user.controller.js';
import { UserEntity } from './user.entity.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  controllers: [UserController],
  providers: [
    UserService,
    PokemonClient,
    { provide: UserRepository, useClass: TypeOrmUserRepository },
  ],
})
export class UserModule {}
