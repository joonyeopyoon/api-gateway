import { Controller, All, Req, Res, Next } from '@nestjs/common';
import type { Request, Response, NextFunction } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { ProxyService } from './proxy.service';

@Controller()
export class ProxyController {
  constructor(private readonly proxyService: ProxyService) {}

  @All('*path')
  async proxy(
    @Req() req: Request,
    @Res() res: Response,
    @Next() next: NextFunction,
  ) {
    let route;
    try {
      route = this.proxyService.match(req.path);
    } catch {
      // 매칭된 route 없으면 NestJS 다른 컨트롤러로 넘김 (e.g. HealthController)
      return next();
    }

    // path prefix를 제거하고 upstream으로 전달
    // e.g. /auth/login → /login (target: http://auth-service)
    const rewritePath = req.path.replace(route.path, '') || '/';

    const proxyMiddleware = createProxyMiddleware({
      target: route.target,
      changeOrigin: true,
      pathRewrite: { [`^${route.path}`]: '' },
      on: {
        error: (err, _req, proxyRes) => {
          const res = proxyRes as Response;
          res.status(502).json({ message: 'Bad Gateway', upstream: route.target });
        },
      },
    });

    proxyMiddleware(req, res, next);
  }
}
