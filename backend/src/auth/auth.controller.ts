import { Body, Controller, Get, HttpCode, Patch, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentUser, Public, TokenService } from '@nestjs/authentication';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UsersRepository, type User } from '../users/users.repository.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

/** Sign-in attempts per IP per minute. */
const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
    private readonly users: UsersRepository,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  async register(@Body({ schema: registerSchema }) body: RegisterInput) {
    const user = await this.credentials.register(body.email, body.username, body.password, body.name);
    return this.session(user);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginInput) {
    const user = await this.credentials.verify(body.login, body.password);
    if (!user) throw new UnauthorizedException('Нэвтрэх нэр эсвэл нууц үг буруу байна');
    return this.session(user);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }

  /** Name (null or empty clears it) and username. */
  @ApiBearerAuth()
  @Patch('me')
  updateMe(@CurrentUser('id') userId: string, @Body({ schema: updateProfileSchema }) body: UpdateProfileInput) {
    const name = body.name === undefined ? undefined : body.name || null;
    return this.users.updateProfile(userId, { name, username: body.username });
  }

  @ApiBearerAuth()
  @Throttle(AUTH_THROTTLE)
  @Post('password')
  @HttpCode(204)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body({ schema: changePasswordSchema }) body: ChangePasswordInput,
  ) {
    await this.credentials.changePassword(userId, body.currentPassword, body.newPassword);
  }

  private async session(user: User) {
    const { accessToken, expiresIn } = await this.tokens.issue(user.id, { method: 'password' });
    return { accessToken, expiresIn, user };
  }
}
