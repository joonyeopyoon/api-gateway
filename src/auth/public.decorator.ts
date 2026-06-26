import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** 이 데코레이터가 붙은 핸들러는 JWT 검증을 건너뜁니다. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
