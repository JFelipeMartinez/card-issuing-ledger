import { Body, Controller, Headers, HttpCode, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type IdParams, idParams } from '../http/schemas.js';
import { ZodPipe } from '../http/zod.pipe.js';
import {
  type AuthorizeBody,
  authorizeBody,
  type CaptureBody,
  captureBody,
  type RefundBody,
  refundBody,
} from './authorizations.schemas.js';
import { AuthorizationsService } from './authorizations.service.js';

@Controller('authorizations')
export class AuthorizationsController {
  constructor(private readonly authorizations: AuthorizationsService) {}

  @Post()
  async authorize(
    @Body(new ZodPipe(authorizeBody)) body: AuthorizeBody,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authorizations.authorize(body, key);
    response.status(result.statusCode);
    return result.body;
  }

  @Post(':id/capture')
  async capture(
    @Param(new ZodPipe(idParams)) { id }: IdParams,
    @Body(new ZodPipe(captureBody)) body: CaptureBody,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authorizations.capture(id, body, key);
    response.status(result.statusCode);
    return result.body;
  }

  @Post(':id/void')
  @HttpCode(200)
  void(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.authorizations.void(id);
  }

  @Post(':id/refunds')
  async refund(
    @Param(new ZodPipe(idParams)) { id }: IdParams,
    @Body(new ZodPipe(refundBody)) body: RefundBody,
    @Headers('idempotency-key') key: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authorizations.refund(id, body, key);
    response.status(result.statusCode);
    return result.body;
  }
}
