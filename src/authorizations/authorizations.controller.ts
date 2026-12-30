import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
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
  authorize(@Body(new ZodPipe(authorizeBody)) body: AuthorizeBody) {
    return this.authorizations.authorize(body);
  }

  @Post(':id/capture')
  @HttpCode(200)
  capture(@Param(new ZodPipe(idParams)) { id }: IdParams, @Body(new ZodPipe(captureBody)) body: CaptureBody) {
    return this.authorizations.capture(id, body);
  }

  @Post(':id/void')
  @HttpCode(200)
  void(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.authorizations.void(id);
  }

  @Post(':id/refunds')
  refund(@Param(new ZodPipe(idParams)) { id }: IdParams, @Body(new ZodPipe(refundBody)) body: RefundBody) {
    return this.authorizations.refund(id, body);
  }
}
