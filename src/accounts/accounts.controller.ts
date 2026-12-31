import { Body, Controller, Get, Headers, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type IdParams, idParams } from '../http/schemas.js';
import { ZodPipe } from '../http/zod.pipe.js';
import { type CreateAccountBody, createAccountBody, type PaymentBody, paymentBody } from './accounts.schemas.js';
import { AccountsService } from './accounts.service.js';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Post()
  create(@Body(new ZodPipe(createAccountBody)) body: CreateAccountBody) {
    return this.accounts.create(body);
  }

  @Get(':id')
  get(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.accounts.get(id);
  }

  @Get(':id/statement')
  statement(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.accounts.statement(id);
  }

  @Post(':id/payments')
  async pay(
    @Param(new ZodPipe(idParams)) { id }: IdParams,
    @Body(new ZodPipe(paymentBody)) body: PaymentBody,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.accounts.pay(id, body, key);
    response.status(result.statusCode);
    return result.body;
  }

  @Post(':id/cards')
  issueCard(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.accounts.issueCard(id);
  }
}
