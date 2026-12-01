import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  ValidationPipe,
} from '@nestjs/common';
import { UserInputDto } from './dto/user-input.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { UserWithPokemonNamesDto } from './dto/user-with-pokemon-names.dto.js';
import { UserService } from './user.service.js';

const validateInput = new ValidationPipe({ transform: true, whitelist: true });

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  /**
   * Create a user
   * @throws {400} Invalid input.
   */
  @Post()
  create(@Body(validateInput) input: UserInputDto): Promise<UserResponseDto> {
    return this.userService.create(input);
  }

  /**
   * List all users
   * @throws {502} PokéAPI request failed.
   */
  @Get()
  findAll(): Promise<UserWithPokemonNamesDto[]> {
    return this.userService.findAll();
  }

  /**
   * Find a user by id
   * @throws {404} User not found.
   * @throws {502} PokéAPI request failed.
   */
  @Get(':id')
  findById(@Param('id') id: string): Promise<UserWithPokemonNamesDto> {
    return this.userService.findById(id);
  }

  /**
   * Replace a user
   * @throws {400} Invalid input.
   * @throws {404} User not found.
   */
  @Put(':id')
  update(
    @Param('id') id: string,
    @Body(validateInput) input: UserInputDto,
  ): Promise<UserResponseDto> {
    return this.userService.update(id, input);
  }

  /**
   * Delete a user
   * @throws {404} User not found.
   */
  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.userService.delete(id);
  }
}
