import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  RequestTimeoutException,
} from '@nestjs/common';
import { Observable, throwError, TimeoutError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';
import { ProxyService } from '../proxy/proxy.service';

const DEFAULT_TIMEOUT_MS = 30_000;

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  constructor(private readonly proxyService: ProxyService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();

    let timeoutMs = DEFAULT_TIMEOUT_MS;
    try {
      const route = this.proxyService.match(req.path);
      timeoutMs = (route as any).timeout ?? DEFAULT_TIMEOUT_MS;
    } catch {
      // 매칭 없으면 기본값 사용
    }

    return next.handle().pipe(
      timeout(timeoutMs),
      catchError((err) => {
        if (err instanceof TimeoutError) {
          return throwError(() => new RequestTimeoutException(`Upstream timeout after ${timeoutMs}ms`));
        }
        return throwError(() => err);
      }),
    );
  }
}
