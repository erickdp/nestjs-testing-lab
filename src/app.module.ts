import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { databaseOptions } from './database/database.options.js';
import { UserModule } from './user/user.module.js';

@Module({
  imports: [TypeOrmModule.forRoot(databaseOptions), UserModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
