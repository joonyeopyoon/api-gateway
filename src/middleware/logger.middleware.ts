import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const { method, path, ip } = req;
    const requestId = req.headers['x-request-id'];
    const start = Date.now();

    res.on('finish', () => {
      const elapsed = Date.now() - start;
      this.logger.log(
        `${method} ${path} ${res.statusCode} ${elapsed}ms [${requestId}] ${ip}`,
      );
    });

    next();
  }
}
