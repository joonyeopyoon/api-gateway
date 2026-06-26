import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProxyService } from '../proxy/proxy.service';

export const ROLES_KEY = 'roles';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private proxyService: ProxyService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    // routes.yaml의 roles 필드 확인
    let requiredRoles: string[] = [];
    try {
      const route = this.proxyService.match(req.path);
      requiredRoles = (route as any).roles ?? [];
    } catch {
      return true;
    }

    if (!requiredRoles.length) return true;

    const user = req.user;
    if (!user) throw new ForbiddenException('No user context');

    const hasRole = requiredRoles.some((r) => user.roles?.includes(r));
    if (!hasRole) throw new ForbiddenException('Insufficient role');

    return true;
  }
}
