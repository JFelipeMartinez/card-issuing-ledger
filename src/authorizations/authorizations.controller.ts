import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { type IdParams, idParams } from '../http/schemas.js';
import { ZodPipe } from '../http/zod.pipe.js';
import { type AuthorizeBody, authorizeBody } from './authorizations.schemas.js';
import { AuthorizationsService } from './authorizations.service.js';

@Controller('authorizations')
export class AuthorizationsController {
  constructor(private readonly authorizations: AuthorizationsService) {}

  @Post()
  authorize(@Body(new ZodPipe(authorizeBody)) body: AuthorizeBody) {
    return this.authorizations.authorize(body);
  }

  @Post(':id/void')
  @HttpCode(200)
  void(@Param(new ZodPipe(idParams)) { id }: IdParams) {
    return this.authorizations.void(id);
  }
}
