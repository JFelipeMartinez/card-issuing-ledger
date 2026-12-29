import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.js';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (error instanceof z.ZodError) {
      response.status(400).json({ error: 'validation_error', details: z.flattenError(error) });
      return;
    }
    if (error instanceof AppError) {
      response.status(error.statusCode).json({ error: error.code, message: error.message });
      return;
    }
    // Raised by Nest itself, e.g. unknown routes and malformed JSON.
    if (error instanceof HttpException) {
      const status = error.getStatus();
      response.status(status).json({ error: (HttpStatus[status] ?? 'http_error').toLowerCase(), message: error.message });
      return;
    }
    this.logger.error(error instanceof Error ? error.stack : error);
    response.status(500).json({ error: 'internal_error', message: 'Unexpected error' });
  }
}
