import { Controller, Get } from '@nestjs/common';
import { ProxyService } from './proxy/proxy.service';
import { Public } from './auth/public.decorator';

@Controller()
export class AppController {
  constructor(private readonly proxyService: ProxyService) {}

  @Public()
  @Get()
  root() {
    return {
      name: 'ECO2 API Gateway',
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      routes: this.proxyService.getRoutes().map((r) => ({
        path: r.path,
        target: r.target,
        public: r.public ?? false,
      })),
    };
  }
}
