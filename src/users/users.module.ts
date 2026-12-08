import { Module } from '@nestjs/common';
import { InMemoryUserRepository, USER_REPOSITORY } from './users.repository';

@Module({
  providers: [
    {
      provide: USER_REPOSITORY,
      useClass: InMemoryUserRepository,
    },
  ],
  exports: [USER_REPOSITORY],
})
export class UsersModule {}
