import { Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { RouteConfig, RoutesFile } from '../config/route.types';

@Injectable()
export class ProxyService implements OnModuleInit {
  private routes: RouteConfig[] = [];

  onModuleInit() {
    const filePath = path.resolve(process.cwd(), 'config/routes.yaml');
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = yaml.load(raw) as RoutesFile;
    this.routes = parsed.routes;
  }

  match(requestPath: string): RouteConfig {
    // 가장 긴 prefix가 먼저 매칭되도록 정렬
    const sorted = [...this.routes].sort((a, b) => b.path.length - a.path.length);
    const route = sorted.find((r) => requestPath.startsWith(r.path));
    if (!route) {
      throw new NotFoundException(`No route matched for path: ${requestPath}`);
    }
    return route;
  }

  getRoutes(): RouteConfig[] {
    return this.routes;
  }
}
