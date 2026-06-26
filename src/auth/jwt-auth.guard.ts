import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ProxyService } from '../proxy/proxy.service';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    private proxyService: ProxyService,
  ) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();

    // 1. 인프라 경로는 Guard 이전에 통과
    //    ProxyController의 @All('*path') 가 /health/* 를 먼저 가로채기 때문에
    //    HealthController의 @Public() 이 반영되지 않는 구조적 한계를 여기서 보완
    if (req.path === '/' || req.path.startsWith('/health')) return true;

    // 2. @Public() 데코레이터가 붙은 핸들러는 통과
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // 3. routes.yaml에서 public: true 인 경로도 통과
    try {
      const route = this.proxyService.match(req.path);
      if (route.public) return true;
    } catch {
      // 매칭된 route 없음 — JWT 검증으로 넘김
    }

    return super.canActivate(context);
  }

  handleRequest<TUser = any>(err: unknown, user: TUser): TUser {
    if (err || !user) {
      throw new UnauthorizedException('Invalid or missing token');
    }
    return user;
  }
}
