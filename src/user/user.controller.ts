import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import * as z from 'zod';
import type { User } from './user.js';
import { UserService } from './user.service.js';

const userInputSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});
type UserInput = z.infer<typeof userInputSchema>;

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  create(
    @Body({
      schema: userInputSchema,
      pipes: [new StandardSchemaValidationPipe()],
    })
    input: UserInput,
  ): Promise<User> {
    return this.userService.create(input);
  }

  @Get()
  findAll(): Promise<User[]> {
    return this.userService.findAll();
  }

  @Get(':id')
  findById(@Param('id') id: string): Promise<User> {
    return this.userService.findById(id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body({
      schema: userInputSchema,
      pipes: [new StandardSchemaValidationPipe()],
    })
    input: UserInput,
  ): Promise<User> {
    return this.userService.update(id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string): Promise<void> {
    return this.userService.delete(id);
  }
}
