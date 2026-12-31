import { BadRequestException, Injectable } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository, type User } from '../users/users.repository.js';

@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async register(email: string, username: string, password: string, name?: string): Promise<User> {
    return this.users.create(email, username, name, await this.passwordHasher.hash(password));
  }

  /** The user, or null when the email or username, or the password, is wrong (same timing either way). */
  async verify(login: string, password: string): Promise<User | null> {
    const found = await this.users.findCredentials(login);
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!valid || !found) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.passwordHasher.hash(password));
    }
    return found.user;
  }

  /**
   * A wrong current password is a 400, not a 401: the app signs out on 401, and the
   * token itself is fine.
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const hash = await this.users.findPasswordHash(userId);
    if (!(await this.passwordHasher.verify(currentPassword, hash ?? undefined)) || !hash) {
      throw new BadRequestException('Одоогийн нууц үг буруу байна');
    }
    await this.users.updatePasswordHash(userId, await this.passwordHasher.hash(newPassword));
  }
}
