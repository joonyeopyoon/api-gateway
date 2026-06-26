export interface RouteConfig {
  path: string;
  target: string;
  public?: boolean;
  timeout?: number;
}

export interface RoutesFile {
  routes: RouteConfig[];
}
