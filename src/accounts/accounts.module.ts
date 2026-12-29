import { Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller.js';
import { AccountsService } from './accounts.service.js';
import { CardsController } from './cards.controller.js';

@Module({
  controllers: [AccountsController, CardsController],
  providers: [AccountsService],
})
export class AccountsModule {}
