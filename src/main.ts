import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { TimeoutInterceptor } from './interceptors/timeout.interceptor';
import { ProxyService } from './proxy/proxy.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const reflector = app.get(Reflector);
  const proxyService = app.get(ProxyService);

  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalGuards(
    new JwtAuthGuard(reflector, proxyService),
    new RolesGuard(reflector, proxyService),
  );
  app.useGlobalInterceptors(new TimeoutInterceptor(proxyService));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
