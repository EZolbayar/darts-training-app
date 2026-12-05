import type { User } from '../users/users.repository.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    // Bearer-only API: the module runs with `refreshToken: false`.
    refreshTokens: false;
  }
}
