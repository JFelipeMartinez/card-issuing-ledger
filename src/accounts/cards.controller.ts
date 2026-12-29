import { Body, Controller, Param, Patch } from '@nestjs/common';
import { type IdParams, idParams } from '../http/schemas.js';
import { ZodPipe } from '../http/zod.pipe.js';
import { type CardStatusBody, cardStatusBody } from './accounts.schemas.js';
import { AccountsService } from './accounts.service.js';

@Controller('cards')
export class CardsController {
  constructor(private readonly accounts: AccountsService) {}

  @Patch(':id')
  setStatus(
    @Param(new ZodPipe(idParams)) { id }: IdParams,
    @Body(new ZodPipe(cardStatusBody)) { status }: CardStatusBody,
  ) {
    return this.accounts.setCardStatus(id, status);
  }
}
