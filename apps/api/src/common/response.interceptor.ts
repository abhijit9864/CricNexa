import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '@cricnexa/shared';
import { RESPONSE_MESSAGE_KEY } from './decorators';

/**
 * Globally enforces the CricNexa API Response Wrapper rule:
 * Outer keys MUST strictly be `success`, `message`, and optional `data`.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const customMessage = this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    return next.handle().pipe(
      map((payload) => {
        if (
          payload &&
          typeof payload === 'object' &&
          'success' in payload &&
          'message' in payload &&
          typeof payload.success === 'boolean' &&
          typeof payload.message === 'string'
        ) {
          return payload as ApiResponse<T>;
        }
        return {
          success: true,
          message: customMessage || 'Request processed successfully.',
          data: payload as T,
        };
      }),
    );
  }
}
