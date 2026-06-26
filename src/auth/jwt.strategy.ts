import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy, StrategyOptionsWithoutRequest } from 'passport-jwt';
import { passportJwtSecret } from 'jwks-rsa';

export interface JwtPayload {
  sub: string;
  email?: string;
  roles?: string[];
}

function buildOptions(config: ConfigService): StrategyOptionsWithoutRequest {
  const jwksUri = config.get<string>('JWKS_URI');
  const jwtSecret = config.get<string>('JWT_SECRET');

  if (!jwksUri && !jwtSecret) {
    throw new Error('JWT_SECRET or JWKS_URI must be set');
  }

  const base = {
    jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
    ignoreExpiration: false,
  };

  if (jwksUri) {
    return {
      ...base,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 5,
        jwksUri,
      }) as any,
    };
  }

  return { ...base, secretOrKey: jwtSecret! };
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(config: ConfigService) {
    super(buildOptions(config));
    const mode = config.get('JWKS_URI') ? `JWKS → ${config.get('JWKS_URI')}` : 'Secret (local)';
    this.logger.log(`JWT mode: ${mode}`);
  }

  validate(payload: JwtPayload) {
    return {
      sub: payload.sub,
      email: payload.email,
      roles: payload.roles ?? [],
    };
  }
}
