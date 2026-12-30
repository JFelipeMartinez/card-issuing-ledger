import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { AccountsModule } from './accounts/accounts.module.js';
import { AuthorizationsModule } from './authorizations/authorizations.module.js';
import { DbModule } from './db/db.module.js';
import { HealthController } from './health/health.controller.js';
import { CamelCaseInterceptor } from './http/camel-case.interceptor.js';
import { ErrorFilter } from './http/error.filter.js';

@Module({
  imports: [DbModule, AccountsModule, AuthorizationsModule],
  controllers: [HealthController],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: CamelCaseInterceptor },
    { provide: APP_FILTER, useClass: ErrorFilter },
  ],
})
export class AppModule {}
